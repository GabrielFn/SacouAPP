using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sacou.Modules.Identity.AccountErasure;
using Sacou.Modules.Identity.Contracts;
using Sacou.Modules.Identity.Domain.Users;
using Sacou.Modules.Identity.Infrastructure;
using Sacou.Shared.Results;

namespace Sacou.Modules.Identity.DeleteAccountByOperator;

/// <summary>
/// The account deletion the operator runs for a request by e-mail (E6.9), by the exact Firebase login only: the same
/// steps as <c>DELETE /v1/me</c> (<see cref="AccountErasureSteps"/>, ADR 0056, D7), without the recent login and
/// without the blockers (<see cref="ErasurePasses.ByOperator"/>): a group that loses its last admin gets the oldest
/// active member with an account as Admin (question 231). A login with no user and no mark writes nothing.
/// </summary>
internal sealed partial class DeleteAccountByOperatorHandler(
    IUserStore users,
    IDeletedAccountStore deletedAccounts,
    IEnumerable<IAccountErasure> erasures,
    IEnumerable<IAccountDeletionBlockers> blockers,
    TimeProvider time,
    ILogger<DeleteAccountByOperatorHandler> logger)
{
    private readonly AccountErasureSteps steps = new(deletedAccounts, erasures);

    public async Task<Result<OperatorAccountDeletion>> HandleAsync(string uid, CancellationToken cancellationToken)
    {
        var started = time.GetTimestamp();
        var subject = AuthSubject.Create(uid);
        if (subject.IsFailure)
        {
            return Result.Failure<OperatorAccountDeletion>(OperatorAccountDeletionRefusals.InvalidSubject);
        }

        if (await users.FindIdAsync(subject.Value, cancellationToken).ConfigureAwait(false) is not { } user)
        {
            // Criterion 5: no mark is written for a login that has no account; a wrong UID must show up as one.
            var deletion = await deletedAccounts.IsDeletedAsync(subject.Value, cancellationToken).ConfigureAwait(false)
                ? OperatorAccountDeletion.AlreadyErased(time.GetElapsedTime(started))
                : OperatorAccountDeletion.NoAccount(time.GetElapsedTime(started));
            NothingToErase(logger, deletion.Outcome);
            return Result.Success(deletion);
        }

        // The groups where the person is the last admin and someone could take over: those the erasure promotes in.
        var lastAdmin = await LastAdminGroupsAsync(user, cancellationToken).ConfigureAwait(false);
        try
        {
            var erased = await steps.RunAsync(user, subject.Value, ErasurePasses.ByOperator, time.GetUtcNow(), cancellationToken).ConfigureAwait(false);
            var withoutAdmin = erased.Groups;
            var deletion = new OperatorAccountDeletion(
                OperatorAccountDeletionOutcome.Erased, lastAdmin.Except(withoutAdmin).Count(), withoutAdmin.Count, time.GetElapsedTime(started));
            Erased(logger, deletion.GroupsWithNewAdmin, deletion.GroupsWithoutAdmin);
            return Result.Success(deletion);
        }
        catch (DbException exception)
        {
            return Interrupted(exception);
        }
        catch (DbUpdateException exception)
        {
            return Interrupted(exception);
        }
    }

    private async Task<HashSet<Guid>> LastAdminGroupsAsync(UserId user, CancellationToken cancellationToken)
    {
        var groups = new HashSet<Guid>();
        foreach (var source in blockers)
        {
            var found = await source.FindAsync(user.Value, cancellationToken).ConfigureAwait(false);
            groups.UnionWith(found.Where(blocker => blocker.Kind == DeletionBlockerKind.LastAdmin).Select(blocker => blocker.GroupId));
        }

        return groups;
    }

    /// <summary>Only the exception's type: its message may hold a key's value. Every step is idempotent, so running again finishes.</summary>
    private Result<OperatorAccountDeletion> Interrupted(Exception exception)
    {
        EraseFailed(logger, exception.GetType().Name);
        return Result.Failure<OperatorAccountDeletion>(OperatorAccountDeletionRefusals.Interrupted);
    }

    /// <summary>Only numbers: no login, hash, user, member or group id, no name (ADR 0056, D11).</summary>
    [LoggerMessage(Level = LogLevel.Information, Message = "Account deleted by the operator: {Promoted} groups with a new admin, {WithoutAdmin} groups left without admin.")]
    private static partial void Erased(ILogger logger, int promoted, int withoutAdmin);

    [LoggerMessage(Level = LogLevel.Information, Message = "Account deletion by the operator found nothing to erase ({Outcome}).")]
    private static partial void NothingToErase(ILogger logger, OperatorAccountDeletionOutcome outcome);

    [LoggerMessage(Level = LogLevel.Warning, Message = "An account deletion by the operator failed ({ExceptionType}); running again finishes it.")]
    private static partial void EraseFailed(ILogger logger, string exceptionType);
}

/// <summary>
/// Never an answer of a route: only the operation command reads it. Not an <c>*Errors</c> class, so the catalog of the
/// API's error codes (<c>ErrorCodeCatalog</c>, OpenAPI) leaves it out.
/// </summary>
internal static class OperatorAccountDeletionRefusals
{
    public static readonly Error InvalidSubject = new(OperatorAccountDeletionCodes.InvalidSubject, ErrorKind.Validation);

    public static readonly Error Interrupted = new(OperatorAccountDeletionCodes.Interrupted, ErrorKind.Unavailable);
}
