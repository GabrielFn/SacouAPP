using System.Data.Common;
using Microsoft.Extensions.Logging.Abstractions;
using Sacou.Modules.Identity.Contracts;
using Sacou.Modules.Identity.DeleteAccountByOperator;
using Sacou.Modules.Identity.Domain.Users;
using Sacou.Modules.Identity.Tests.Http;
using Sacou.Shared.Results;
using Sacou.Tests.TestSupport;
using Xunit;

namespace Sacou.Modules.Identity.Tests.DeleteAccountByOperator;

/// <summary>The operator's deletion (E6.9, S1), with the modules and the stores faked: criteria 1, 2, 4, 5 and 9.</summary>
public sealed class DeleteAccountByOperatorHandlerTests
{
    private const string Uid = "uid-asked-by-email";

    private static readonly DateTimeOffset Now = new(2026, 11, 30, 12, 0, 0, TimeSpan.Zero);

    private readonly InMemoryUserStore users = new();

    /// <summary>Criterion 9: the same steps as <c>DELETE /v1/me</c>, both passes in <c>AfterRestore</c>, never <c>Checked</c>.</summary>
    [Fact]
    public async Task Account_IsErasedThenDeletedThenSwept_InAfterRestore()
    {
        var user = await RegisterAsync();
        var erasure = new ScriptedErasure();

        var deletion = await HandleAsync(erasure);

        Assert.Equal(OperatorAccountDeletionOutcome.Erased, deletion.Value.Outcome);
        Assert.Equal([(user.Value, ErasureMode.AfterRestore), (user.Value, ErasureMode.AfterRestore)], erasure.Calls);
        Assert.Equal([Uid], users.DeletedSubjects);
        Assert.Empty(users.Subjects);
    }

    /// <summary>Criteria 1 and 2: promoted = last-admin groups that did not come back without admin; each group counts once.</summary>
    [Fact]
    public async Task Counts_PromotedAndWithoutAdmin_EachGroupOnce()
    {
        await RegisterAsync();
        var promoted = Guid.CreateVersion7();
        var lost = Guid.CreateVersion7();
        var alone = Guid.CreateVersion7();
        var erasure = new ScriptedErasure(withoutAdmin: [alone, lost]);

        var deletion = await HandleAsync(erasure, blockers: new ScriptedBlockers([promoted, lost]));

        Assert.Equal(1, deletion.Value.GroupsWithNewAdmin);
        Assert.Equal(2, deletion.Value.GroupsWithoutAdmin);
    }

    /// <summary>Criterion 4: a second run finds the mark, asks no module and writes nothing.</summary>
    [Fact]
    public async Task Marked_IsAlreadyErased_AndAsksNoModule()
    {
        await RegisterAsync();
        await HandleAsync(new ScriptedErasure());
        var erasure = new ScriptedErasure();

        var deletion = await HandleAsync(erasure);

        Assert.Equal(OperatorAccountDeletionOutcome.AlreadyErased, deletion.Value.Outcome);
        Assert.Empty(erasure.Calls);
        Assert.Equal([Uid], users.DeletedSubjects);
    }

    /// <summary>Criterion 5: no user and no mark writes no mark.</summary>
    [Fact]
    public async Task NoUserAndNoMark_IsNoAccount_AndWritesNothing()
    {
        var erasure = new ScriptedErasure();

        var deletion = await HandleAsync(erasure);

        Assert.Equal(OperatorAccountDeletionOutcome.NoAccount, deletion.Value.Outcome);
        Assert.Empty(erasure.Calls);
        Assert.Empty(users.DeletedSubjects);
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    [InlineData("uid com espaço")]
    public async Task InvalidUid_IsRefused_AndAsksNoModule(string uid)
    {
        var erasure = new ScriptedErasure();

        var deletion = await HandleAsync(erasure, uid: uid);

        Assert.Equal(OperatorAccountDeletionCodes.InvalidSubject, deletion.Error.Code);
        Assert.Empty(erasure.Calls);
    }

    /// <summary>A database failure in the middle is a failure to run again, the account still there; the next run finishes.</summary>
    [Fact]
    public async Task DatabaseFailure_IsInterrupted_AndTheNextRunFinishes()
    {
        await RegisterAsync();

        var failed = await HandleAsync(new ScriptedErasure(fails: true));

        Assert.Equal(OperatorAccountDeletionCodes.Interrupted, failed.Error.Code);
        Assert.Equal([Uid], users.Subjects);

        var deletion = await HandleAsync(new ScriptedErasure());

        Assert.Equal(OperatorAccountDeletionOutcome.Erased, deletion.Value.Outcome);
        Assert.Empty(users.Subjects);
    }

    /// <summary>Criterion 11: the preview counts the last-admin groups and asks no module to erase; the account stays.</summary>
    [Fact]
    public async Task Preview_CountsTheLastAdminGroups_AndWritesNothing()
    {
        await RegisterAsync();
        var erasure = new ScriptedErasure();

        var preview = await Handler(erasure, new ScriptedBlockers([Guid.CreateVersion7(), Guid.CreateVersion7()]))
            .PreviewAsync(Uid, TestContext.Current.CancellationToken);

        Assert.Equal(OperatorAccountDeletionOutcome.Previewed, preview.Value.Outcome);
        Assert.Equal(2, preview.Value.GroupsWithNewAdmin);
        Assert.Empty(erasure.Calls);
        Assert.Equal([Uid], users.Subjects);
        Assert.Empty(users.DeletedSubjects);
    }

    /// <summary>Criterion 11: a preview of a login with no account is the same "no account" or "already erased".</summary>
    [Fact]
    public async Task Preview_WithoutAccount_IsNoAccount_ThenAlreadyErased()
    {
        var none = await Handler(new ScriptedErasure()).PreviewAsync(Uid, TestContext.Current.CancellationToken);
        await RegisterAsync();
        await HandleAsync(new ScriptedErasure());
        var gone = await Handler(new ScriptedErasure()).PreviewAsync(Uid, TestContext.Current.CancellationToken);

        Assert.Equal(OperatorAccountDeletionOutcome.NoAccount, none.Value.Outcome);
        Assert.Equal(OperatorAccountDeletionOutcome.AlreadyErased, gone.Value.Outcome);
    }

    /// <summary>Security review of part 1: a failure of the blockers' read, before any write, is a failure to run again too.</summary>
    [Fact]
    public async Task FailureBeforeTheErasure_IsInterrupted()
    {
        await RegisterAsync();
        var erasure = new ScriptedErasure();

        var failed = await Handler(erasure, new FailingBlockers()).HandleAsync(Uid, TestContext.Current.CancellationToken);

        Assert.Equal(OperatorAccountDeletionCodes.Interrupted, failed.Error.Code);
        Assert.Empty(erasure.Calls);
        Assert.Equal([Uid], users.Subjects);
    }

    [Fact]
    public async Task StoppedRun_IsInterrupted()
    {
        await RegisterAsync();
        using var stop = new CancellationTokenSource();
        await stop.CancelAsync();

        var failed = await Handler(new ScriptedErasure(), new FailingBlockers(cancel: true)).HandleAsync(Uid, stop.Token);

        Assert.Equal(OperatorAccountDeletionCodes.Interrupted, failed.Error.Code);
    }

    private async Task<UserId> RegisterAsync()
    {
        var user = User.Create(AuthSubject.Create(Uid).Value, Now);
        Assert.True(await users.TryCreateAsync(user, TestContext.Current.CancellationToken));
        return user.Id;
    }

    private Task<Result<OperatorAccountDeletion>> HandleAsync(ScriptedErasure erasure, string uid = Uid, ScriptedBlockers? blockers = null) =>
        Handler(erasure, blockers).HandleAsync(uid, TestContext.Current.CancellationToken);

    private DeleteAccountByOperatorHandler Handler(ScriptedErasure erasure, IAccountDeletionBlockers? blockers = null) => new(
        users, users, [erasure], [blockers ?? new ScriptedBlockers([])], new FixedTimeProvider(Now), NullLogger<DeleteAccountByOperatorHandler>.Instance);

    /// <summary>A read of the blockers that fails as a lost connection, wrapped by the execution strategy; or that sees the run stopped.</summary>
    private sealed class FailingBlockers(bool cancel = false) : IAccountDeletionBlockers
    {
        public Task<IReadOnlyList<DeletionBlocker>> FindAsync(Guid userId, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            return cancel
                ? Task.FromResult<IReadOnlyList<DeletionBlocker>>([])
                : throw new InvalidOperationException("transient", new FakeDbException());
        }
    }

    private sealed class ScriptedErasure(IReadOnlyList<Guid>? withoutAdmin = null, bool fails = false) : IAccountErasure
    {
        public List<(Guid UserId, ErasureMode Mode)> Calls { get; } = [];

        public Task<IReadOnlyList<Guid>> EraseAsync(Guid userId, ErasureMode mode, CancellationToken cancellationToken)
        {
            Calls.Add((userId, mode));
            return fails ? throw new FakeDbException() : Task.FromResult(withoutAdmin ?? []);
        }
    }

    private sealed class ScriptedBlockers(IReadOnlyList<Guid> lastAdmin) : IAccountDeletionBlockers
    {
        public Task<IReadOnlyList<DeletionBlocker>> FindAsync(Guid userId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<DeletionBlocker>>([.. lastAdmin.Select(group => new DeletionBlocker(group, "Racha", DeletionBlockerKind.LastAdmin))]);
    }

    private sealed class FakeDbException() : DbException("The database went away.");
}
