using System.Globalization;
using Sacou.Api.Configuration;
using Sacou.Modules.Identity;
using Sacou.Modules.Identity.Contracts;

namespace Sacou.Api.Operations;

/// <summary>
/// <c>delete-account --uid &lt;Firebase UID&gt;</c> (E6.9): the operator deletes, for a request by e-mail, the account
/// of that exact login in the database of <c>SACOU_DATABASE_URL</c>, with the steps of <c>DELETE /v1/me</c> and the
/// promotion of question 231. The output is one line of numbers and codes: never the UID, a hash, an id, a name or a
/// URL; a usage error never echoes an argument, which may be the UID.
/// </summary>
public sealed class DeleteAccountCommand(IReadOnlyList<string> arguments) : IOperationCommand
{
    public const string Name = "delete-account";

    public const int Succeeded = 0;
    public const int UsageError = 2;
    public const int NoAccount = 3;
    public const int Failed = 5;

    private const string UidOption = "--uid";
    private const string Prefix = Name + ": ";

    public async Task<int> RunAsync(IServiceProvider services, TextWriter output, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(output);
        var parsed = Parse(arguments);
        if (parsed.Problem is { } problem)
        {
            return await UsageAsync(output, problem).ConfigureAwait(false);
        }

        var configuration = services.GetRequiredService<IConfiguration>();
        if (string.IsNullOrWhiteSpace(configuration[DatabaseConnectionSetup.ConnectionStringKey]))
        {
            return await UsageAsync(output, "missing " + DatabaseUrl.EnvironmentVariable).ConfigureAwait(false);
        }

        var deleted = await IdentityModule.DeleteAccountAsync(services, parsed.Uid!, cancellationToken).ConfigureAwait(false);
        if (deleted.IsFailure)
        {
            return ExitCodeFor(deleted.Error.Code) == UsageError
                ? await UsageAsync(output, "invalid uid").ConfigureAwait(false)
                : await WriteAsync(output, $"failed ({deleted.Error.Code}); run again", Failed).ConfigureAwait(false);
        }

        var deletion = deleted.Value;
        return deletion.Outcome switch
        {
            OperatorAccountDeletionOutcome.Erased => await WriteAsync(output, Describe(deletion), Succeeded).ConfigureAwait(false),
            OperatorAccountDeletionOutcome.AlreadyErased => await WriteAsync(output, "ok, already erased; nothing to do", Succeeded).ConfigureAwait(false),
            _ => await WriteAsync(output, "no account with this uid; nothing written", NoAccount).ConfigureAwait(false),
        };
    }

    /// <summary>
    /// Exactly <c>--uid &lt;value&gt;</c>, the option in that case and once, the value a login <c>AuthSubject</c>
    /// accepts. The problem never carries a value given: a misplaced UID would land in the output.
    /// </summary>
    internal static ParsedArguments Parse(IReadOnlyList<string> arguments)
    {
        ArgumentNullException.ThrowIfNull(arguments);
        string? uid = null;
        for (var index = 0; index < arguments.Count; index++)
        {
            if (!string.Equals(arguments[index], UidOption, StringComparison.Ordinal))
            {
                return ParsedArguments.Invalid("unknown argument");
            }

            if (uid is not null)
            {
                return ParsedArguments.Invalid(UidOption + " given twice");
            }

            if (index + 1 >= arguments.Count)
            {
                return ParsedArguments.Invalid(UidOption + " without a value");
            }

            uid = arguments[++index];
        }

        if (uid is null)
        {
            return ParsedArguments.Invalid("missing " + UidOption);
        }

        return AuthSubjects.IsWellFormed(uid) ? new ParsedArguments(uid, null) : ParsedArguments.Invalid("invalid uid");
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
        return string.Create(
            CultureInfo.InvariantCulture,
            $"ok, account erased, {deletion.GroupsWithNewAdmin} groups with a new admin, {deletion.GroupsWithoutAdmin} groups left without admin, {deletion.Elapsed.TotalSeconds:0.0} s");
    }

    private static async Task<int> WriteAsync(TextWriter output, string line, int code)
    {
        await output.WriteLineAsync(Prefix + line).ConfigureAwait(false);
        return code;
    }

    private static Task<int> UsageAsync(TextWriter output, string problem) =>
        WriteAsync(output, $"usage: {Name} {UidOption} <Firebase UID>, with {DatabaseUrl.EnvironmentVariable}: {problem}", UsageError);

    /// <summary>The UID, or the problem with the arguments (never a value given).</summary>
    internal sealed record ParsedArguments(string? Uid, string? Problem)
    {
        public static ParsedArguments Invalid(string problem) => new(null, problem);
    }
}
