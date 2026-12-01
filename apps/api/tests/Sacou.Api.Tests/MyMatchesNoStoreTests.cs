using System.Net;
using Xunit;

namespace Sacou.Api.Tests;

/// <summary>R105 S1: the history of the person's own matches is never cached, not even in the 401 (ADR 0055).</summary>
public sealed class MyMatchesNoStoreTests(SacouApiFactory factory) : IClassFixture<SacouApiFactory>
{
    [Fact]
    public async Task MyMatches_WithoutAToken_Is401_AndNoStore()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri("/v1/me/matches?year=2026", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("no-store", response.Headers.CacheControl?.ToString());
    }
}
