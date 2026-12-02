using System.Net.Http.Headers;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Sacou.Modules.Groups;
using Sacou.Modules.Identity;
using Sacou.Modules.Matches;
using Sacou.Modules.Notifications;
using Sacou.Modules.Sessions;
using Sacou.Modules.Stats;
using Sacou.Tests.TestSupport;

namespace Sacou.DevSeed;

/// <summary>The real clock plus an offset, so a round can be made "in the past" and its court written before it is closed.</summary>
internal sealed class SeedClock : TimeProvider
{
    private long offsetTicks;

    public override DateTimeOffset GetUtcNow() => DateTimeOffset.UtcNow.AddTicks(Interlocked.Read(ref offsetTicks));

    public void SetNow(DateTimeOffset moment) => Interlocked.Exchange(ref offsetTicks, (moment - DateTimeOffset.UtcNow).Ticks);

    public void Reset() => Interlocked.Exchange(ref offsetTicks, 0);
}

/// <summary>A route the seed called was refused. Carries only the status and the route, never a body.</summary>
internal sealed class SeedRefusedException(string method, string path, int status)
    : Exception($"{method} {path} answered {status}");

/// <summary>
/// The real API, in this process, on the local database: no port is opened, so the seed is no route anyone can reach.
/// It speaks to the routes as the tester's account with tokens signed by a key made in memory for this run (the same
/// stub the integration tests use), so every row is written by the real handlers and is valid for the projections.
/// </summary>
internal sealed class SeedApi : WebApplicationFactory<Program>
{
    private const string KeyId = "dev-seed-key";
    /// <summary>The key is valid from 12 days ago to 2 days ahead: wide enough for the clock moves of a seed run.</summary>
    private const int KeyValidDaysAhead = 2;
    private const string Roomy = "1000000";

    private readonly string connectionString;
    private readonly TestSigningKey key = TestSigningKey.Create(KeyId, DateTimeOffset.UtcNow.AddDays(KeyValidDaysAhead));
    private readonly StubHttpHandler keys;
    private HttpClient? client;

    public SeedApi(string connectionString)
    {
        this.connectionString = connectionString;
        keys = new StubHttpHandler(_ => StubHttpHandler.Json(TestSigningKeys.Document(key), TimeSpan.FromHours(1)));
    }

    public SeedClock Clock { get; } = new();

    /// <summary>Creates the tables the routes need, in the order Program applies the migrations.</summary>
    public async Task MigrateAsync()
    {
        await IdentityModule.MigrateAsync(Services, CancellationToken.None);
        await GroupsModule.MigrateAsync(Services, CancellationToken.None);
        await SessionsModule.MigrateAsync(Services, CancellationToken.None);
        await MatchesModule.MigrateAsync(Services, CancellationToken.None);
        await StatsModule.MigrateAsync(Services, CancellationToken.None);
        await NotificationsModule.MigrateAsync(Services, CancellationToken.None);
    }

    /// <summary>One call as the person with <paramref name="subject"/>; any answer but a success stops the seed.</summary>
    public async Task<JsonNode?> SendAsync(string subject, HttpMethod method, string path, string? json = null)
    {
        client ??= CreateClient();
        using var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", TokenFor(subject));
        if (json is not null)
        {
            request.Content = new StringContent(json, Encoding.UTF8, "application/json");
        }

        using var response = await client.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            throw new SeedRefusedException(method.Method, path, (int)response.StatusCode);
        }

        var text = await response.Content.ReadAsStringAsync();
        return text.Length == 0 ? null : JsonNode.Parse(text);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        builder.UseContentRoot(ApiContentRoot());
        builder.UseEnvironment(SeedGuard.RequiredEnvironment);
        builder.UseSetting("Firebase:ProjectId", TestIdToken.ProjectId);
        builder.UseSetting("ConnectionStrings:Sacou", connectionString);
        builder.UseSetting("Database:MigrateOnStartup", "false");
        foreach (var window in RateLimitWindows)
        {
            builder.UseSetting($"RateLimiting:{window}:PermitLimit", Roomy);
        }

        builder.UseSetting("RateLimiting:DualConnectionQueue", Roomy);
        builder.UseSetting("RateLimiting:DualConnectionPerUserQueue", Roomy);
        builder.ConfigureServices(services =>
        {
            _ = services.RemoveAll<TimeProvider>();
            _ = services.AddSingleton<TimeProvider>(Clock);
            _ = services.AddHttpClient(IdentityModule.SigningKeysHttpClientName)
                .ConfigurePrimaryHttpMessageHandler(() => keys)
                .SetHandlerLifetime(Timeout.InfiniteTimeSpan);
        });
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            client?.Dispose();
            key.Dispose();
        }

        base.Dispose(disposing);
    }

    private static readonly string[] RateLimitWindows =
    [
        "Global", "SignIn", "Invite", "GroupCreate", "InviteCreate", "Draw", "MemberLevels", "AccountExport",
        "AccountDelete", "CourtSync", "RoundLink", "PushDevice", "Report", "Ops",
    ];

    /// <summary>The API project folder, found from the repository root: the tool is run from a checkout, never published.</summary>
    private static string ApiContentRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "Sacou.slnx")))
        {
            directory = directory.Parent;
        }

        return directory is null
            ? throw new InvalidOperationException("Run the seed from a checkout of the repository.")
            : Path.Combine(directory.FullName, "apps", "api", "src", "Sacou.Api");
    }

    private string TokenFor(string subject) =>
        TestIdToken.Valid(key, DateTimeOffset.FromUnixTimeSeconds(Clock.GetUtcNow().ToUnixTimeSeconds()))
            .With("sub", subject)
            .With("user_id", subject)
            .Sign();
}
