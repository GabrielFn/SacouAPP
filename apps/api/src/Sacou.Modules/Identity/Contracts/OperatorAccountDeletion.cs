namespace Sacou.Modules.Identity.Contracts;

/// <summary>
/// What the operator's <c>delete-account</c> did (E6.9), only numbers (ADR 0056, D11): never the login, its hash, an id
/// or a name. <see cref="GroupsWithNewAdmin"/> and <see cref="GroupsWithoutAdmin"/> count only when
/// <see cref="Outcome"/> is <see cref="OperatorAccountDeletionOutcome.Erased"/>.
/// </summary>
public sealed record OperatorAccountDeletion(
    OperatorAccountDeletionOutcome Outcome, int GroupsWithNewAdmin, int GroupsWithoutAdmin, TimeSpan Elapsed)
{
    public static OperatorAccountDeletion AlreadyErased(TimeSpan elapsed) => new(OperatorAccountDeletionOutcome.AlreadyErased, 0, 0, elapsed);

    /// <summary>The <c>--dry-run</c>: the account is there, <paramref name="wouldPromote"/> groups would get a new admin, nothing written.</summary>
    public static OperatorAccountDeletion Previewed(int wouldPromote, TimeSpan elapsed) => new(OperatorAccountDeletionOutcome.Previewed, wouldPromote, 0, elapsed);

    public static OperatorAccountDeletion NoAccount(TimeSpan elapsed) => new(OperatorAccountDeletionOutcome.NoAccount, 0, 0, elapsed);
}

public enum OperatorAccountDeletionOutcome
{
    /// <summary>The account was there and is gone now: links erased, mark written, user and profile deleted.</summary>
    Erased,

    /// <summary>No user with the login, but its mark is there: deleted before (by the app or a previous run).</summary>
    AlreadyErased,

    /// <summary>No user and no mark: a wrong login, or a person who never signed in. Nothing was written.</summary>
    NoAccount,

    /// <summary>The <c>--dry-run</c> found the account; <c>GroupsWithNewAdmin</c> are the groups that would get one. Nothing written.</summary>
    Previewed,
}

/// <summary>The codes of the operator deletion's failures (E6.9): the command turns each into its exit code, never into a value.</summary>
public static class OperatorAccountDeletionCodes
{
    /// <summary>The login is not one the Identity accepts (1 to 128 visible ASCII characters).</summary>
    public const string InvalidSubject = "identity.operator-deletion-invalid-subject";

    /// <summary>The database failed after the deletion began; every step is idempotent, so running again finishes it (exit 5).</summary>
    public const string Interrupted = "identity.operator-deletion-interrupted";
}
