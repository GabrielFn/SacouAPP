using Sacou.Modules.Groups.Access;
using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Groups.Domain.Invites;
using Sacou.Modules.Groups.Infrastructure;
using Sacou.Modules.Groups.Infrastructure.InviteTokens;
using Sacou.Shared.Results;

namespace Sacou.Modules.Groups.CreateInvite;

/// <summary>
/// A new link: the token comes from the injected generator, only its hash goes to the aggregate, and the
/// invite is created under the group lock, where the caller's role (and, for a mensalista link, the right to mark
/// someone mensalista and the group's mensalistas switch) and the ceiling of open invites are judged. The switch is
/// read before the lock: a settings change racing this request only decides which of the two lands first (ADR 0090, D3a).
/// </summary>
internal sealed class CreateInviteHandler(IGroupStore store, IGroupSettingsStore settings, IInviteTokenGenerator tokens, TimeProvider time)
{
    public async Task<Result<CreateInviteResponse>> HandleAsync(GroupAccess access, MemberType memberType, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(access);
        var now = time.GetUtcNow();
        var token = tokens.NewToken();
        var id = InviteId.New(now);
        var hash = InviteTokenHasher.Hash(token);
        var type = ContractValues.ToDomain(memberType);
        var regularsEnabled = await RegularsEnabledAsync(access, cancellationToken).ConfigureAwait(false);
        var created = await store.ExecuteInGroupLockAsync(
            access.GroupId, group => group.CreateInvite(access.Member.Id, id, hash, type, regularsEnabled, now), cancellationToken).ConfigureAwait(false);
        return created.Match(
            _ => Result.Success(new CreateInviteResponse(id.Value, token, InviteRules.ExpiresAt(now), memberType)),
            Result.Failure<CreateInviteResponse>);
    }

    /// <summary>A group without settings reads as off: never a mensalista link by guess.</summary>
    private async Task<bool> RegularsEnabledAsync(GroupAccess access, CancellationToken cancellationToken)
    {
        var stored = await settings.FindAsync(access.GroupId, cancellationToken).ConfigureAwait(false);
        return stored is not null && AttendanceRulesReader.From(stored.Settings).RegularsEnabled;
    }
}

/// <summary>The only response that ever carries the token: it is not stored, so it cannot be shown again.</summary>
internal sealed record CreateInviteResponse(Guid InviteId, string Token, DateTimeOffset? ExpiresAt, MemberType MemberType)
{
    /// <summary>Never print the token, even by accident in a debugger or a log of the response.</summary>
    public override string ToString() => nameof(CreateInviteResponse);
}
