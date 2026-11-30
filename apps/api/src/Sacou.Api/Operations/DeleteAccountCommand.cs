using System.Data.Common;
using System.Globalization;
using Sacou.Api.Configuration;
using Sacou.Modules.Identity;
using Sacou.Modules.Identity.Contracts;
using Sacou.Shared.Results;

namespace Sacou.Api.Operations;

/// <summary>
/// <c>delete-account --uid &lt;Firebase UID&gt; [--dry-run]</c> (E6.9): the operator deletes, for a request by e-mail,
/// the account of that exact login in the database of <c>SACOU_DATABASE_URL</c>, with the steps of <c>DELETE /v1/me</c>
/// and the promotion of question 231. The UID may come in <see cref="UidVariable"/> instead, so it never sits in the
/// argv of <c>docker run</c> (<c>ps</c>, <c>docker inspect</c>). The command never migrates: a database whose
/// migrations differ from this image's is refused. The output is one line of numbers and codes: never the UID, a hash,
/// an id, a name or a URL; a usage error never echoes an argument, which may be the UID.
/// </summary>
public sealed class DeleteAccountCommand(IReadOnlyList<string> arguments) : IOperationCommand
{
    public const string Name = "delete-account";

    /// <summary>The UID out of the argv (security review of part 1): <c>docker run -e SACOU_DELETE_UID</c>, read by <c>read -rs</c>.</summary>
    public const string UidVariable = "SACOU_DELETE_UID";

    public const int Succeeded = 0;
    public const int UsageError = 2;
    public const int NoAccount = 3;
    public const int Failed = 5;

    /// <summary>The database did not answer before the deletion began: nothing was written.</summary>
    internal const string DatabaseUnavailableCode = "database-unavailable";

    private const string UidOption = "--uid";
    private const string DryRunOption = "--dry-run";
    private const string Prefix = Name + ": ";

    public async Task<int> RunAsync(IServiceProvider services, TextWriter output, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(output);
        var configuration = services.GetRequiredService<IConfiguration>();
        var parsed = Parse(arguments, configuration[UidVariable]);
        if (parsed.Problem is { } problem)
        {
            return await UsageAsync(output, problem).ConfigureAwait(false);
        }

        if (string.IsNullOrWhiteSpace(configuration[DatabaseConnectionSetup.ConnectionStringKey]))
        {
            return await UsageAsync(output, "missing " + DatabaseUrl.EnvironmentVariable).ConfigureAwait(false);
        }

        if (await CheckDatabaseAsync(services, cancellationToken).ConfigureAwait(false) is { } refusal)
        {
            return refusal == DatabaseUnavailableCode
                ? await WriteAsync(output, $"failed ({DatabaseUnavailableCode}); run again", Failed).ConfigureAwait(false)
                : await UsageAsync(output, refusal).ConfigureAwait(false);
        }

        var result = parsed.DryRun
            ? await IdentityModule.PreviewAccountDeletionAsync(services, parsed.Uid!, cancellationToken).ConfigureAwait(false)
            : await IdentityModule.DeleteAccountAsync(services, parsed.Uid!, cancellationToken).ConfigureAwait(false);
        return await ReportAsync(output, result).ConfigureAwait(false);
    }

    /// <summary>
    /// <c>--uid &lt;value&gt;</c> or <see cref="UidVariable"/> (one of them, never both) and <c>--dry-run</c>, in any
    /// order, each at most once, in that exact case; the UID one a login <c>AuthSubject</c> accepts. The problem never
    /// carries a value given: a misplaced UID would land in the output.
    /// </summary>
    internal static ParsedArguments Parse(IReadOnlyList<string> arguments, string? uidFromEnvironment = null)
    {
        ArgumentNullException.ThrowIfNull(arguments);
        string? uid = null;
        var dryRun = false;
        for (var index = 0; index < arguments.Count; index++)
        {
            var argument = arguments[index];
            if (string.Equals(argument, DryRunOption, StringComparison.Ordinal))
            {
                if (dryRun)
                {
                    return ParsedArguments.Invalid(DryRunOption + " given twice");
                }

                dryRun = true;
                continue;
            }

            if (!string.Equals(argument, UidOption, StringComparison.Ordinal))
            {
                return ParsedArguments.Invalid("unknown argument");
            }

            if (uid is not null)
            {
                return ParsedArguments.Invalid(UidOption + " given twice");
            }

            // An option where the value goes (`--uid --dry-run`) is a forgotten UID, never a UID.
            if (index + 1 >= arguments.Count || IsOption(arguments[index + 1]))
            {
                return ParsedArguments.Invalid(UidOption + " without a value");
            }

            uid = arguments[++index];
        }

        return WithUid(uid, uidFromEnvironment, dryRun);
    }

    /// <summary>The UID from the option or from <see cref="UidVariable"/>: exactly one of them, well formed.</summary>
    private static ParsedArguments WithUid(string? fromOption, string? fromEnvironment, bool dryRun)
    {
        if (!string.IsNullOrEmpty(fromEnvironment) && fromOption is not null)
        {
            return ParsedArguments.Invalid($"{UidOption} and {UidVariable} both given");
        }

        var uid = string.IsNullOrEmpty(fromEnvironment) ? fromOption : fromEnvironment;
        if (uid is null)
        {
            return ParsedArguments.Invalid($"missing {UidOption} (or {UidVariable})");
        }

        return AuthSubjects.IsWellFormed(uid) ? new ParsedArguments(uid, dryRun, null) : ParsedArguments.Invalid("invalid uid");
    }

    /// <summary>The exit code of each failure of the handler; any code it does not know is a failure to run again (5).</summary>
    internal static int ExitCodeFor(string code) => code switch
    {
        OperatorAccountDeletionCodes.InvalidSubject => UsageError,
        _ => Failed,
    };

    internal static string Describe(OperatorAccountDeletion deletion)
    {
        ArgumentNullException.ThrowIfNull(deletion);
        return deletion.Outcome switch
        {
            OperatorAccountDeletionOutcome.Previewed => string.Create(
                CultureInfo.InvariantCulture, $"dry run, account found, {deletion.GroupsWithNewAdmin} groups would get a new admin; nothing written"),
            OperatorAccountDeletionOutcome.AlreadyErased => "ok, already erased; nothing to do",
            OperatorAccountDeletionOutcome.NoAccount => "no account with this uid; nothing written",
            _ => string.Create(
                CultureInfo.InvariantCulture,
                $"ok, account erased, {deletion.GroupsWithNewAdmin} groups with a new admin, {deletion.GroupsWithoutAdmin} groups left without admin, {deletion.Elapsed.TotalSeconds:0.0} s"),
        };
    }

    /// <summary>
    /// Criteria 12 and 13, before any read of a person: the database has the Identity schema and exactly this image's
    /// migrations, in every module. Null when it does; otherwise the problem, or <see cref="DatabaseUnavailableCode"/>.
    /// </summary>
    private static async Task<string?> CheckDatabaseAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        try
        {
            if (!await IdentityModule.SchemaExistsAsync(services, cancellationToken).ConfigureAwait(false))
            {
                return DatabaseUrl.EnvironmentVariable + " has no identity schema (not the API's database)";
            }

            return await DatabaseMigrations.MatchAsync(services, cancellationToken).ConfigureAwait(false)
                ? null
                : "database migrations differ from this image (run the image deployed in the service)";
        }
        catch (DbException)
        {
            return DatabaseUnavailableCode;
        }
        catch (InvalidOperationException exception) when (exception.InnerException is DbException)
        {
            // The execution strategy of Npgsql wraps a failure it takes for transient (a timeout, a refused connection).
            return DatabaseUnavailableCode;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            return DatabaseUnavailableCode;
        }
    }

    private static async Task<int> ReportAsync(TextWriter output, Result<OperatorAccountDeletion> result)
    {
        if (result.IsFailure)
        {
            return ExitCodeFor(result.Error.Code) == UsageError
                ? await UsageAsync(output, "invalid uid").ConfigureAwait(false)
                : await WriteAsync(output, $"failed ({result.Error.Code}); run again", Failed).ConfigureAwait(false);
        }

        var code = result.Value.Outcome == OperatorAccountDeletionOutcome.NoAccount ? NoAccount : Succeeded;
        return await WriteAsync(output, Describe(result.Value), code).ConfigureAwait(false);
    }

    private static bool IsOption(string argument) =>
        string.Equals(argument, UidOption, StringComparison.Ordinal) || string.Equals(argument, DryRunOption, StringComparison.Ordinal);

    private static async Task<int> WriteAsync(TextWriter output, string line, int code)
    {
        await output.WriteLineAsync(Prefix + line).ConfigureAwait(false);
        return code;
    }

    private static Task<int> UsageAsync(TextWriter output, string problem) =>
        WriteAsync(output, $"usage: {Name} {UidOption} <Firebase UID> [{DryRunOption}], or the UID in {UidVariable}, with {DatabaseUrl.EnvironmentVariable}: {problem}", UsageError);

    /// <summary>The UID and the mode, or the problem with the arguments (never a value given).</summary>
    internal sealed record ParsedArguments(string? Uid, bool DryRun, string? Problem)
    {
        public static ParsedArguments Invalid(string problem) => new(null, false, problem);
    }
}
