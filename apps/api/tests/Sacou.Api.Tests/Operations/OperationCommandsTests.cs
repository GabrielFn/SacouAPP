using Sacou.Api.Operations;
using Sacou.Modules.Identity.Contracts;
using Xunit;

namespace Sacou.Api.Tests.Operations;

/// <summary>Door 1 of E6.3: only the command's name turns the binary into a command; the server starts otherwise (criterion 9).</summary>
public sealed class OperationCommandsTests
{
    [Theory]
    [InlineData]
    [InlineData("--urls", "http://0.0.0.0:8080")]
    [InlineData("Reapply-Deletions")]
    [InlineData("--reapply-deletions")]
    [InlineData("Delete-Account")]
    [InlineData("DELETE-ACCOUNT")]
    [InlineData("--uid", "x", "delete-account")]
    [InlineData(" delete-account")]
    public void WithoutTheCommandName_TheServerStarts(params string[] args) => Assert.Null(OperationCommands.TryMatch(args));

    [Fact]
    public void TheCommandName_PicksTheReapply() =>
        Assert.IsType<ReapplyDeletionsCommand>(OperationCommands.TryMatch(["reapply-deletions", "--dump-created-at", "2026-11-25T04:00:00Z"]));

    /// <summary>E6.9, criterion 10: the second command, by its exact name only.</summary>
    [Fact]
    public void TheCommandName_PicksTheDeletion() =>
        Assert.IsType<DeleteAccountCommand>(OperationCommands.TryMatch(["delete-account", "--uid", "abc"]));

    /// <summary>E6.9, criterion 6: exactly <c>--uid</c> with a login <c>AuthSubject</c> accepts.</summary>
    [Theory]
    [InlineData("abc")]
    [InlineData("aZ3kP9qL2mN8xR4tV6yB1cD5fG7h")]
    public void DeleteAccount_TakesTheUid(string uid) => Assert.Equal(uid, DeleteAccountCommand.Parse(["--uid", uid]).Uid);

    [Theory]
    [InlineData]
    [InlineData("--uid")]
    [InlineData("--uid", "uid-a", "uid-b")]
    [InlineData("--uid", "  ")]
    [InlineData("--uid", "")]
    [InlineData("--UID", "uid-x")]
    [InlineData("--uid=uid-x")]
    [InlineData("--uid", "uid-x", "--uid", "uid-x")]
    [InlineData("--dry-run", "--dry-run", "--uid", "uid-x")]
    [InlineData("--uid", "--dry-run")]
    [InlineData("--uid", "--dry-run", "uid-x")]
    [InlineData("--Dry-Run", "--uid", "uid-x")]
    [InlineData("--dry-run")]
    [InlineData("uid-x", "--uid")]
    public void DeleteAccount_WrongArguments_AreAUsageError(params string[] arguments)
    {
        var parsed = DeleteAccountCommand.Parse(arguments);

        Assert.Null(parsed.Uid);
        Assert.NotNull(parsed.Problem);
        Assert.All(arguments.Where(argument => argument.Trim().Length > 0 && !argument.StartsWith("--", StringComparison.Ordinal)),
            value => Assert.DoesNotContain(value, parsed.Problem, StringComparison.Ordinal));
    }

    /// <summary>E6.9, criterion 11: <c>--dry-run</c> in either place gives the same preview; without it, the command deletes.</summary>
    [Theory]
    [InlineData(true, "--dry-run", "--uid", "uid-x")]
    [InlineData(true, "--uid", "uid-x", "--dry-run")]
    [InlineData(false, "--uid", "uid-x")]
    public void DeleteAccount_DryRun_InAnyOrder(bool dryRun, params string[] arguments)
    {
        var parsed = DeleteAccountCommand.Parse(arguments);

        Assert.Null(parsed.Problem);
        Assert.Equal("uid-x", parsed.Uid);
        Assert.Equal(dryRun, parsed.DryRun);
    }

    /// <summary>Security review of part 1: the UID may come in SACOU_DELETE_UID, out of the argv; never both ways.</summary>
    [Theory]
    [InlineData("uid-env", new string[0], "uid-env", false)]
    [InlineData("uid-env", new[] { "--dry-run" }, "uid-env", true)]
    [InlineData("", new[] { "--uid", "uid-x" }, "uid-x", false)]
    public void DeleteAccount_TakesTheUidFromTheEnvironment(string environment, string[] arguments, string expected, bool dryRun)
    {
        var parsed = DeleteAccountCommand.Parse(arguments, environment);

        Assert.Equal(expected, parsed.Uid);
        Assert.Equal(dryRun, parsed.DryRun);
    }

    [Theory]
    [InlineData("uid-env", "--uid", "uid-x")]
    [InlineData("uid com espaço")]
    [InlineData("   ")]
    public void DeleteAccount_WrongUidFromTheEnvironment_IsAUsageError(string environment, params string[] arguments)
    {
        var parsed = DeleteAccountCommand.Parse(arguments, environment);

        Assert.Null(parsed.Uid);
        Assert.NotNull(parsed.Problem);
        Assert.DoesNotContain(environment.Trim() is { Length: > 0 } value ? value : "\0", parsed.Problem, StringComparison.Ordinal);
    }

    [Fact]
    public void Preview_IsOneLineOfNumbers() => Assert.Equal(
        "dry run, account found, 2 groups would get a new admin; nothing written",
        DeleteAccountCommand.Describe(OperatorAccountDeletion.Previewed(2, TimeSpan.FromMilliseconds(30))));

    /// <summary>E6.9, criterion 8: only numbers, in the culture-free form.</summary>
    [Fact]
    public void Deletion_IsOneLineOfNumbers() => Assert.Equal(
        "ok, account erased, 1 groups with a new admin, 0 groups left without admin, 0.4 s",
        DeleteAccountCommand.Describe(new OperatorAccountDeletion(OperatorAccountDeletionOutcome.Erased, 1, 0, TimeSpan.FromMilliseconds(420))));

    [Theory]
    [InlineData(OperatorAccountDeletionCodes.InvalidSubject, DeleteAccountCommand.UsageError)]
    [InlineData(OperatorAccountDeletionCodes.Interrupted, DeleteAccountCommand.Failed)]
    [InlineData("groups.some-failure-of-tomorrow", DeleteAccountCommand.Failed)]
    public void DeleteAccount_EachFailure_HasItsExitCode(string code, int expected) => Assert.Equal(expected, DeleteAccountCommand.ExitCodeFor(code));

    [Theory]
    [InlineData("2026-11-25T04:00:00Z", "2026-11-25T04:00:00+00:00")]
    [InlineData("2026-11-25T01:00:00-03:00", "2026-11-25T04:00:00+00:00")]
    [InlineData("2026-11-25T04:00:00.5Z", "2026-11-25T04:00:00.5+00:00")]
    public void DumpCreatedAt_IsAnInstantWithItsOffset(string value, string expected) =>
        Assert.Equal(DateTimeOffset.Parse(expected, System.Globalization.CultureInfo.InvariantCulture), ReapplyDeletionsCommand.ParseDumpCreatedAt(["--dump-created-at", value]));

    [Theory]
    [InlineData("--dump-created-at", "2026-11-25T04:00:00")]
    [InlineData("--dump-created-at", "25/11/2026 04:00")]
    [InlineData("--dump-created-at", "")]
    [InlineData("--dump-created-at")]
    [InlineData("2026-11-25T04:00:00Z")]
    [InlineData("--dump-created-at", "2026-11-25T04:00:00Z", "--extra")]
    [InlineData("--dump-created-at=2026-11-25T04:00:00Z")]
    public void DumpCreatedAt_MissingOrWithoutOffset_IsAUsageError(params string[] arguments) =>
        Assert.Null(ReapplyDeletionsCommand.ParseDumpCreatedAt(arguments));

    /// <summary>
    /// S2: each refusal of the handler has its exit code, and any other failure, even one never seen before, is a 5
    /// (run again), never a 0 nor the 4 of the dump guard.
    /// </summary>
    [Theory]
    [InlineData(DeletionMarkRetention.DumpOlderThanRetentionCode, ReapplyDeletionsCommand.DumpTooOld)]
    [InlineData(ReapplyDeletionsCodes.SourceUnreadable, ReapplyDeletionsCommand.SourceUnreadable)]
    [InlineData(ReapplyDeletionsCodes.SourceCanWrite, ReapplyDeletionsCommand.UsageError)]
    [InlineData(ReapplyDeletionsCodes.SourceIsTarget, ReapplyDeletionsCommand.UsageError)]
    [InlineData(ReapplyDeletionsCodes.TargetAheadOfSource, ReapplyDeletionsCommand.UsageError)]
    [InlineData(ReapplyDeletionsCodes.Interrupted, ReapplyDeletionsCommand.Failed)]
    [InlineData("groups.some-failure-of-tomorrow", ReapplyDeletionsCommand.Failed)]
    public void EachRefusal_HasItsExitCode(string code, int expected) => Assert.Equal(expected, ReapplyDeletionsCommand.ExitCodeFor(code));

    /// <summary>Criterion 11: the same host (any case), port and database on both sides; the user and password do not matter.</summary>
    [Theory]
    [InlineData("Host=db.neon.tech;Port=5432;Database=sacou;Username=sacou_api", "Host=DB.neon.tech;Port=5432;Database=sacou;Username=sacou_backup", true)]
    [InlineData("Host=db.neon.tech;Database=sacou", "Host=db.neon.tech;Port=5432;Database=sacou", true)]
    [InlineData("Host=db.neon.tech;Port=5432;Database=sacou_restore", "Host=db.neon.tech;Port=5432;Database=sacou", false)]
    [InlineData("Host=db.neon.tech;Port=5433;Database=sacou", "Host=db.neon.tech;Port=5432;Database=sacou", false)]
    [InlineData("Host=other.neon.tech;Port=5432;Database=sacou", "Host=db.neon.tech;Port=5432;Database=sacou", false)]
    [InlineData("Host=db.neon.tech;Port=5432;Database=Sacou", "Host=db.neon.tech;Port=5432;Database=sacou", false)]
    [InlineData("Host=DB.NEON.TECH;Port=5432;Database=sacou", "Host=db.neon.tech;Port=5432;Database=sacou;Password=x", true)]
    [InlineData("Host=db.neon.tech;Port=5432;Database=sacou", "Host=db.neon.tech;Port=5432;Database=sacou_replica", false)]
    public void SameDatabase_IsHostPortAndDatabase(string target, string source, bool same) =>
        Assert.Equal(same, ReapplyDeletionsCommand.SameDatabase(target, source));

    /// <summary>Criterion 6: only numbers, in the culture-free form.</summary>
    [Fact]
    public void Summary_IsOneLineOfNumbers() => Assert.Equal(
        "ok, 7 marks, 2 new marks, 1 accounts erased, 0 groups left without admin, 1.3 s",
        ReapplyDeletionsCommand.Describe(new ReapplyDeletionsSummary(7, 2, 1, 1, 0, TimeSpan.FromMilliseconds(1260))));
}
