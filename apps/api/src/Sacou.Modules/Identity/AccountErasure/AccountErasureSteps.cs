using Sacou.Modules.Identity.Contracts;
using Sacou.Modules.Identity.Domain.Users;
using Sacou.Modules.Identity.Infrastructure;

namespace Sacou.Modules.Identity.AccountErasure;

/// <summary>
/// Steps (2) to (4) of the account deletion (ADR 0056, D7), shared by <c>DELETE /v1/me</c> and the operator's
/// <c>delete-account</c> (E6.9): (2) each module erases the person's links in <see cref="ErasurePasses.First"/>; (3)
/// the Identity writes the mark and deletes the user and the profile, under the login's lock; (4) each module erases
/// again in <see cref="ErasurePasses.Sweep"/>, for whatever joined in between. A <see cref="ErasureMode.Checked"/> first
/// pass that finds blockers stops before (3). Every step is idempotent: a failure in the middle is cured by running again.
/// </summary>
internal sealed class AccountErasureSteps(IDeletedAccountStore deletedAccounts, IEnumerable<IAccountErasure> erasures)
{
    public async Task<AccountErasureResult> RunAsync(
        UserId user, AuthSubject subject, ErasurePasses passes, DateTimeOffset now, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(passes);
        var first = await EraseAsync(user, passes.First, cancellationToken).ConfigureAwait(false);
        if (passes.First == ErasureMode.Checked && first.Count > 0)
        {
            return AccountErasureResult.Blocked(first);
        }

        await deletedAccounts.DeleteAsync(user, subject, now, cancellationToken).ConfigureAwait(false);
        var swept = await EraseAsync(user, passes.Sweep, cancellationToken).ConfigureAwait(false);
        return AccountErasureResult.Erased([.. first.Union(swept).Order()]);
    }

    private async Task<IReadOnlyList<Guid>> EraseAsync(UserId user, ErasureMode mode, CancellationToken cancellationToken)
    {
        var groups = new List<Guid>();
        foreach (var erasure in erasures)
        {
            groups.AddRange(await erasure.EraseAsync(user.Value, mode, cancellationToken).ConfigureAwait(false));
        }

        return [.. groups.Order()];
    }
}

/// <summary>The mode of the first pass and of the sweep: the caller's choice, the only difference between the two callers.</summary>
internal sealed record ErasurePasses(ErasureMode First, ErasureMode Sweep)
{
    /// <summary>The person, in the app: the blockers are judged under the locks, nobody is promoted.</summary>
    public static readonly ErasurePasses ByOwner = new(ErasureMode.Checked, ErasureMode.Sweep);

    /// <summary>
    /// The operator, for a request by e-mail (E6.9): the person cannot hand the groups over, so nothing blocks and the
    /// oldest active member with an account becomes Admin, in the sweep too (a group made between the two passes).
    /// </summary>
    public static readonly ErasurePasses ByOperator = new(ErasureMode.AfterRestore, ErasureMode.AfterRestore);
}

/// <summary>
/// <see cref="IsBlocked"/>: the first pass found blockers and nothing was written; <see cref="Groups"/> are those
/// blockers. Otherwise the account is gone and <see cref="Groups"/> are what the passes returned (with
/// <see cref="ErasureMode.AfterRestore"/>, the groups left without admin), sorted, each once.
/// </summary>
internal sealed record AccountErasureResult(bool IsBlocked, IReadOnlyList<Guid> Groups)
{
    public static AccountErasureResult Blocked(IReadOnlyList<Guid> groups) => new(true, groups);

    public static AccountErasureResult Erased(IReadOnlyList<Guid> groups) => new(false, groups);
}
