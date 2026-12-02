using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Matches.Contracts;
using Sacou.Modules.Sessions.Contracts;
using Sacou.Modules.Stats.Infrastructure;
using Sacou.Modules.Stats.Projections;
using Sacou.Modules.Stats.RatingParameters;
using Xunit;

namespace Sacou.Modules.Stats.Tests.Projections;

/// <summary>3.9 of E3.9 without a database: a projection is rebuilt only when its key changes, and a pool only when its inputs do.</summary>
public sealed class StatsProjectorTests
{
    private static readonly Guid GroupId = Guid.Parse("00000000-0000-4000-8000-000000000001");
    private static readonly Guid RoundId = Guid.Parse("00000000-0000-4000-8000-000000000002");
    private static readonly Guid StreamId = Guid.Parse("00000000-0000-4000-8000-000000000003");
    private static readonly Guid Ana = Guid.Parse("00000000-0000-4000-8000-0000000000a1");
    private static readonly Guid Bia = Guid.Parse("00000000-0000-4000-8000-0000000000b1");
    private static readonly DateTimeOffset StartsAt = new(2026, 11, 20, 23, 30, 0, TimeSpan.Zero);
    private static readonly SummaryRules Indoor = new(GameModality.Indoor6x6, MvpEnabled: true, MvpByStats: true, IndividualPoints: false);

    private readonly FakeRounds rounds = new();
    private readonly FakeCourts courts = new();
    private readonly FakeStore store = new();
    private readonly FakeLevels levels = new();
    private readonly GroupRebuildGate gate = new(Options.Create(new StatsRebuildOptions()));

    [Fact]
    public async Task RoundWithoutStream_IsAnEmptySummary_AndNothingIsReplayedNorStored()
    {
        rounds.Add(Round());

        var projection = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);

        Assert.NotNull(projection);
        Assert.Same(SessionSummary.Empty, projection.Summary);
        Assert.Equal(0, courts.Summaries);
        Assert.Empty(store.Projections);
    }

    [Fact]
    public async Task RoundOfAnotherGroup_IsNull()
    {
        rounds.Add(Round());

        Assert.Null(await Projector().GetRoundAsync(GroupId, Guid.NewGuid(), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task StaleRound_IsRebuiltOnce_AndThenReadFromItsRow()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);

        var first = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);
        var second = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);

        Assert.Equal(1, courts.Summaries);
        Assert.Equal(SummaryJson.Write(first!.Summary), SummaryJson.Write(second!.Summary));
        Assert.Equal(["w"], store.Members.Where(row => row.MemberId == Ana).Select(row => row.Results));
    }

    [Fact]
    public async Task MoreEvents_OrOtherFacts_RebuildTheRound()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);

        courts.Stream(StreamId, eventCount: 5);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        rounds.Replace(Round() with { Summary = Indoor with { IndividualPoints = true } });
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);

        Assert.Equal(3, courts.Summaries);
    }

    [Fact]
    public async Task UnreadableStoredSummary_IsRebuilt()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        store.CorruptSummaries();

        var projection = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);

        Assert.Equal(2, courts.Summaries);
        Assert.Single(projection!.Summary.FinishedMatches);
    }

    [Fact]
    public async Task CanceledRound_StaysReadable_ButCountsInNoSumNorRating()
    {
        rounds.Add(Round() with { State = RoundState.Canceled });
        courts.Stream(StreamId, eventCount: 4);

        var projection = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);

        Assert.Single(projection!.Summary.FinishedMatches);
        Assert.False(Assert.Single(store.Projections.Values).Counts);
        Assert.Empty(store.Members);
        Assert.Empty(store.Ratings);
    }

    [Fact]
    public async Task ExportRead_RebuildsTheStaleRound_AndFoldsNoPool()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);

        var listed = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);

        Assert.Equal(RoundId, Assert.Single(listed).Facts.RoundId);
        Assert.Equal(1, courts.Summaries);
        Assert.Equal(0, store.Swaps);
        Assert.Empty(store.Ratings);
    }

    [Fact]
    public async Task Pool_IsSwappedOnlyWhenItsInputsChange_AndTheGradeIsAnInput()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(2, store.Swaps);
        var before = store.Ratings.Single(row => row.MemberId == Bia);

        levels.Grade(Bia, 45, LevelSource.Admin);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);

        var after = store.Ratings.Single(row => row.MemberId == Bia);
        Assert.Equal(3, store.Swaps);
        Assert.Equal((45, "admin"), (after.SeedTenths, after.SeedSource));
        Assert.NotEqual(before.Mu, after.Mu);
        Assert.Equal(1, after.MatchesRated);
    }

    [Fact]
    public async Task BeachRound_RatesTheBeachPool_AndLeavesTheIndoorOneEmpty()
    {
        rounds.Add(Round() with { Summary = Indoor with { Modality = GameModality.Beach2x2 } });
        courts.Stream(StreamId, eventCount: 4);

        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);

        Assert.All(store.Ratings, row => Assert.Equal("beach", row.Pool));
        Assert.Equal(2, store.Ratings.Count);
    }

    [Fact]
    public async Task RowOfAnOlderProjectionVersion_OrAnotherStream_IsRebuilt_AndAnEqualRowIsNot()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(1, courts.Summaries);

        store.OlderVersion();
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(2, courts.Summaries);

        courts.Stream(Guid.NewGuid(), eventCount: 4);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(3, courts.Summaries);
    }

    [Fact]
    public async Task CancelThenUncancel_RemovesAndRestoresTheMemberRowsAndTheRating()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(2, store.Ratings.Count);

        rounds.Replace(Round() with { State = RoundState.Canceled });
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Empty(store.Members);
        Assert.Empty(store.Ratings);

        rounds.Replace(Round());
        _ = await Projector().GetGroupAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(2, store.Members.Count);
        Assert.Equal(2, store.Ratings.Count);
        Assert.All(store.Ratings, row => Assert.Equal(1, row.MatchesRated));
    }

    /// <summary>
    /// Condition 1 of the review of part 4a: the read of a round replays only that round; while another counted round
    /// of the group is stale, the pools wait, and the read that freshens the last one folds them.
    /// </summary>
    [Fact]
    public async Task RoundRead_ReplaysOnlyItsRound_AndThePoolsWaitForTheLastStaleRound()
    {
        var later = Guid.Parse("00000000-0000-4000-8000-000000000012");
        rounds.Add(Round());
        rounds.Add(Round() with { RoundId = later, StartsAt = StartsAt.AddDays(7) });
        courts.Stream(RoundId, StreamId, eventCount: 4);
        courts.Stream(later, Guid.NewGuid(), eventCount: 4);

        _ = await Projector().GetRoundAsync(GroupId, later, TestContext.Current.CancellationToken);

        Assert.Equal(1, courts.Summaries);
        Assert.Equal(0, store.Swaps);
        Assert.Equal([later], store.Projections.Keys);

        _ = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);

        Assert.Equal(2, courts.Summaries);
        Assert.Equal(2, store.Swaps);
        Assert.All(store.Ratings, row => Assert.Equal(2, row.MatchesRated));
    }

    /// <summary>A canceled round left stale is not waited for: it is in no pool.</summary>
    [Fact]
    public async Task StaleCanceledRound_DoesNotHoldThePools()
    {
        var canceled = Guid.Parse("00000000-0000-4000-8000-000000000013");
        rounds.Add(Round());
        rounds.Add(Round() with { RoundId = canceled, State = RoundState.Canceled });
        courts.Stream(RoundId, StreamId, eventCount: 4);
        courts.Stream(canceled, Guid.NewGuid(), eventCount: 4);

        _ = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);

        Assert.Equal(1, courts.Summaries);
        Assert.Equal(2, store.Swaps);
    }

    /// <summary>
    /// Condition 2 of the review of part 4a: a rebuild that lost a race writes an older key and other ratings after the
    /// newer ones; nothing trusts them, so the next read redoes the round and the pools to the same values.
    /// </summary>
    [Fact]
    public async Task OlderWriteAfterANewerOne_IsNeverServed_AndTheNextReadRedoesIt()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        var fresh = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);
        var ratings = store.Ratings.Select(row => (row.MemberId, row.Mu, row.Sigma)).ToList();

        store.LoseTheRace();
        var again = await Projector().GetRoundAsync(GroupId, RoundId, TestContext.Current.CancellationToken);

        Assert.Equal(2, courts.Summaries);
        Assert.Equal(fresh!.Summary.Players, again!.Summary.Players, (left, right) => left.MemberId == right.MemberId && left.PlusMinus == right.PlusMinus);
        Assert.Single(again.Summary.FinishedMatches);
        Assert.Equal(ratings, store.Ratings.Select(row => (row.MemberId, row.Mu, row.Sigma)));
    }

    [Fact]
    public async Task Logs_CarryNoRatingValueNorSummary()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        levels.Grade(Bia, 45, LevelSource.Admin);
        var sink = new List<string>();
        var ratings = new RatingProjector(levels, store, EmbeddedRatingParams.Load(), TimeProvider.System, new CapturingLogger<RatingProjector>(sink));
        var projector = new StatsProjector(rounds, courts, store, ratings, Budget(), gate, TimeProvider.System, new CapturingLogger<StatsProjector>(sink));

        _ = await projector.GetGroupAsync(GroupId, TestContext.Current.CancellationToken);

        Assert.NotEmpty(sink);
        foreach (var line in sink)
        {
            foreach (var word in new[] { "mu", "sigma", "seed", "level", "45", "mvp", "summary" })
            {
                Assert.DoesNotContain(word, line, StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    private sealed class CapturingLogger<T>(List<string> sink) : Microsoft.Extensions.Logging.ILogger<T>
    {
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(Microsoft.Extensions.Logging.LogLevel logLevel) => true;

        public void Log<TState>(
            Microsoft.Extensions.Logging.LogLevel logLevel, Microsoft.Extensions.Logging.EventId eventId, TState state,
            Exception? exception, Func<TState, Exception?, string> formatter) => sink.Add(formatter(state, exception));
    }

    /// <summary>25 stale rounds: one request rebuilds 20 and leaves 5 out of its read; the next request rebuilds those 5 (question 189).</summary>
    [Fact]
    public async Task PastTheBudgetOfARequest_TheRestStayStale_AndTheNextRequestRebuildsThem()
    {
        const int StaleRounds = 25;
        var budget = new StatsRebuildOptions().MaxRebuildsPerRequest;
        foreach (var index in Enumerable.Range(0, StaleRounds))
        {
            var roundId = Guid.NewGuid();
            rounds.Add(Round() with { RoundId = roundId, StartsAt = StartsAt.AddDays(index) });
            courts.Stream(roundId, Guid.NewGuid(), eventCount: 4);
        }

        var first = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(budget, first.Count);
        Assert.Equal(budget, courts.Summaries);

        var second = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(StaleRounds, second.Count);
        Assert.Equal(StaleRounds, courts.Summaries);
    }

    /// <summary>A court that cannot be summarized now leaves the round stale, with nothing stored; the next read rebuilds it.</summary>
    [Fact]
    public async Task ABusyCourt_LeavesTheRoundStale_AndTheNextReadRebuildsIt()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        courts.Busy = true;

        Assert.Empty(await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken));
        Assert.Empty(store.Projections);

        courts.Busy = false;
        Assert.Single(await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken));
        Assert.Single(store.Projections);
    }

    /// <summary>
    /// R105 S4, risk 1: a row of an older projection version that cannot be rebuilt now (busy court) is still served,
    /// so the bump never takes a round out of a read; the next read rebuilds it to the current version.
    /// </summary>
    [Fact]
    public async Task OlderVersionRow_ThatCannotBeRebuiltNow_IsServed_AndTheNextReadRebuildsIt()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        store.OlderVersion();
        courts.Busy = true;

        var served = Assert.Single(await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken));
        Assert.Equal(2, served.Summary.Players.Count);
        Assert.Equal(ProjectionKeys.ProjectionVersion - 1, Assert.Single(store.Projections.Values).ProjectionVersion);

        courts.Busy = false;
        _ = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(ProjectionKeys.ProjectionVersion, Assert.Single(store.Projections.Values).ProjectionVersion);
        Assert.Equal(3, courts.Summaries);
    }

    /// <summary>The serve and the coverage of each player land in the member row (R105 S4).</summary>
    [Fact]
    public async Task MemberRows_CarryTheServeAndTheCoverage()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);

        var ana = Assert.Single(store.Members, row => row.MemberId == Ana);
        Assert.Equal((5, 3, 3, 2), (ana.Serves, ana.ServePointsWon, ana.TeamPointsOnCourt, ana.AttributedTeamPointsOnCourt));
    }

    /// <summary>Two reads of a stale group at once: the second waits for the first's turn, then reads the row it stored: one rebuild.</summary>
    [Fact]
    public async Task TwoReadsOfAGroupAtOnce_RebuildEachRoundOnce()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        courts.Hold = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var first = Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        await courts.Started.Task.WaitAsync(TestContext.Current.CancellationToken);
        var second = Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        courts.Hold.SetResult();

        Assert.All(await Task.WhenAll(first, second), read => Assert.Single(read));
        Assert.Equal(1, courts.Summaries);
        Assert.Equal(0, gate.GroupsInUse);
    }

    /// <summary>A read with no turn of the group in time rebuilds nothing and reads what is stored.</summary>
    [Fact]
    public async Task NoTurnOfTheGroupInTime_ReadsWithoutRebuilding()
    {
        var shortGate = new GroupRebuildGate(Options.Create(new StatsRebuildOptions { GroupWaitMilliseconds = 1 }));
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        courts.Hold = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var first = Projector(shortGate).ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        await courts.Started.Task.WaitAsync(TestContext.Current.CancellationToken);
        var second = await Projector(shortGate).ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        courts.Hold.SetResult();

        Assert.Empty(second);
        Assert.Single(await first);
        Assert.Equal(1, courts.Summaries);
    }

    private static RebuildBudget Budget() => new(Options.Create(new StatsRebuildOptions()));

    private StatsProjector Projector(GroupRebuildGate? turns = null)
    {
        var parameters = EmbeddedRatingParams.Load();
        var ratings = new RatingProjector(levels, store, parameters, TimeProvider.System, NullLogger<RatingProjector>.Instance);
        return new StatsProjector(rounds, courts, store, ratings, Budget(), turns ?? gate, TimeProvider.System, NullLogger<StatsProjector>.Instance);
    }

    private static RoundFacts Round() => new(RoundId, RoundState.Scheduled, StartsAt, new DateOnly(2026, 11, 20), Indoor);

    /// <summary>Ana beats Bia once, 3 to 1.</summary>
    private static SessionSummary OneMatch() => new(
        1,
        [new FinishedMatchSummary(Guid.NewGuid(), CourtSide.A, [Ana], [Bia], [Ana], [Bia], 3, 1)],
        [
            Player(Ana, MatchOutcome.Win, 2, CourtSide.A) with { Serves = 5, ServePointsWon = 3, TeamPointsOnCourt = 3, AttributedTeamPointsOnCourt = 2 },
            Player(Bia, MatchOutcome.Loss, -2, CourtSide.B),
        ],
        new SideHighlightsSummary(new MostWinsSummary(CourtSide.A, 1), new LongestStreakSummary(CourtSide.A, 1)),
        new MvpSummary(MvpKind.Player, [Ana], CourtSide.A, 1, 1, 2, 1),
        Ranking: null);

    private static PlayerSummary Player(Guid memberId, MatchOutcome result, int plusMinus, CourtSide side) => new(
        memberId,
        1,
        result == MatchOutcome.Win ? 1 : 0,
        result == MatchOutcome.Loss ? 1 : 0,
        0,
        plusMinus > 0 ? 3 : 1,
        plusMinus > 0 ? 1 : 3,
        plusMinus,
        result == MatchOutcome.Win ? 1 : 0,
        result == MatchOutcome.Win ? 1 : 0,
        [result],
        new PointsByKindSummary(0, 0, 0, 0),
        side);

    private sealed class FakeRounds : IRoundFacts
    {
        private readonly List<RoundFacts> all = [];

        public void Add(RoundFacts facts) => all.Add(facts);

        public void Replace(RoundFacts facts)
        {
            all.Clear();
            all.Add(facts);
        }

        public Task<RoundFacts?> FindAsync(Guid groupId, Guid roundId, CancellationToken cancellationToken) =>
            Task.FromResult(all.FirstOrDefault(facts => facts.RoundId == roundId));

        public Task<IReadOnlyList<RoundFacts>> ListAsync(Guid groupId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<RoundFacts>>(groupId == GroupId ? [.. all] : []);
    }

    private sealed class FakeCourts : ICourtSessionResults
    {
        private readonly Dictionary<Guid, CourtStreamHead> heads = [];
        private int summaries;

        public int Summaries => Volatile.Read(ref summaries);

        /// <summary>While true, the court cannot be summarized (every build of a snapshot busy).</summary>
        public bool Busy { get; set; }

        /// <summary>When set, each summary waits for it, after <see cref="Started"/>.</summary>
        public TaskCompletionSource? Hold { get; set; }

        public TaskCompletionSource Started { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public void Stream(Guid courtSessionId, int eventCount) => Stream(RoundId, courtSessionId, eventCount);

        public void Stream(Guid roundId, Guid courtSessionId, int eventCount) => heads[roundId] = new CourtStreamHead(roundId, courtSessionId, eventCount);

        public Task<CourtStreamHead?> FindOfRoundAsync(Guid groupId, Guid roundId, CancellationToken cancellationToken) =>
            Task.FromResult(heads.GetValueOrDefault(roundId));

        public Task<IReadOnlyList<CourtStreamHead>> ListOfGroupAsync(Guid groupId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<CourtStreamHead>>([.. heads.Values]);

        public async Task<CourtSessionResults?> SummarizeAsync(CourtStreamHead stream, SummaryRules rules, CancellationToken cancellationToken)
        {
            _ = Interlocked.Increment(ref summaries);
            Started.TrySetResult();
            if (Hold is { } hold)
            {
                await hold.Task.WaitAsync(cancellationToken);
            }

            return Busy ? null : new CourtSessionResults(stream.EventCount, OneMatch());
        }
    }

    private sealed class FakeStore : IStatsStore
    {
        public Dictionary<Guid, RoundProjectionRow> Projections { get; } = [];

        public List<RoundMemberStatsRow> Members { get; } = [];

        public List<MemberRatingRow> Ratings { get; } = [];

        public int Swaps { get; private set; }

        private readonly Dictionary<string, RatingPoolRow> pools = new(StringComparer.Ordinal);

        public void OlderVersion()
        {
            foreach (var (roundId, row) in Projections.ToList())
            {
                Projections[roundId] = new RoundProjectionRow
                {
                    RoundId = row.RoundId,
                    GroupId = row.GroupId,
                    CourtSessionId = row.CourtSessionId,
                    EventCount = row.EventCount,
                    ProjectionVersion = ProjectionKeys.ProjectionVersion - 1,
                    FactsHash = row.FactsHash,
                    StartsAt = row.StartsAt,
                    LocalDate = row.LocalDate,
                    Counts = row.Counts,
                    Modality = row.Modality,
                    FinishedMatches = row.FinishedMatches,
                    RebuiltAt = row.RebuiltAt,
                    Summary = row.Summary,
                };
            }
        }

        /// <summary>What an older rebuild leaves when it lands last: the old facts of the round, an old pool hash, other ratings.</summary>
        public void LoseTheRace()
        {
            foreach (var (roundId, row) in Projections.ToList())
            {
                Projections[roundId] = new RoundProjectionRow
                {
                    RoundId = row.RoundId,
                    GroupId = row.GroupId,
                    CourtSessionId = row.CourtSessionId,
                    EventCount = row.EventCount,
                    ProjectionVersion = row.ProjectionVersion,
                    FactsHash = "older",
                    StartsAt = row.StartsAt,
                    LocalDate = row.LocalDate,
                    Counts = row.Counts,
                    Modality = row.Modality,
                    FinishedMatches = 0,
                    RebuiltAt = row.RebuiltAt,
                    Summary = SummaryJson.Write(SessionSummary.Empty),
                };
            }

            foreach (var key in pools.Keys.ToList())
            {
                pools[key] = new RatingPoolRow { GroupId = GroupId, Pool = key, InputsHash = "older", ParamsVersion = 1, RebuiltAt = StartsAt };
            }

            for (var index = 0; index < Ratings.Count; index++)
            {
                var row = Ratings[index];
                Ratings[index] = new MemberRatingRow
                {
                    GroupId = row.GroupId,
                    Pool = row.Pool,
                    MemberId = row.MemberId,
                    Mu = 1,
                    Sigma = 1,
                    SeedTenths = row.SeedTenths,
                    SeedSource = row.SeedSource,
                    MatchesRated = row.MatchesRated,
                };
            }
        }

        public void CorruptSummaries()
        {
            foreach (var (roundId, row) in Projections.ToList())
            {
                Projections[roundId] = new RoundProjectionRow
                {
                    RoundId = row.RoundId,
                    GroupId = row.GroupId,
                    CourtSessionId = row.CourtSessionId,
                    EventCount = row.EventCount,
                    ProjectionVersion = row.ProjectionVersion,
                    FactsHash = row.FactsHash,
                    StartsAt = row.StartsAt,
                    LocalDate = row.LocalDate,
                    Counts = row.Counts,
                    Modality = row.Modality,
                    FinishedMatches = row.FinishedMatches,
                    RebuiltAt = row.RebuiltAt,
                    Summary = "{\"players\":7}",
                };
            }
        }

        public Task<IReadOnlyList<RoundProjectionRow>> ListProjectionsAsync(Guid groupId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<RoundProjectionRow>>([.. Projections.Values.Where(row => row.GroupId == groupId)]);

        public Task<bool> SaveProjectionAsync(RoundProjectionRow projection, IReadOnlyList<RoundMemberStatsRow> members, CancellationToken cancellationToken)
        {
            Projections[projection.RoundId] = projection;
            _ = Members.RemoveAll(row => row.RoundId == projection.RoundId);
            Members.AddRange(members);
            return Task.FromResult(true);
        }

        public Task<IReadOnlyList<RatingPoolRow>> ListPoolsAsync(Guid groupId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<RatingPoolRow>>([.. pools.Values]);

        public Task SwapPoolAsync(RatingPoolRow pool, IReadOnlyList<MemberRatingRow> ratings, CancellationToken cancellationToken)
        {
            Swaps++;
            pools[pool.Pool] = pool;
            _ = Ratings.RemoveAll(row => row.Pool == pool.Pool);
            Ratings.AddRange(ratings);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeLevels : IMemberLevels
    {
        private readonly Dictionary<Guid, ResolvedLevel> graded = [];

        public void Grade(Guid memberId, int tenths, LevelSource source) => graded[memberId] = new ResolvedLevel(memberId, tenths, source);

        public Task<IReadOnlyList<ResolvedLevel>> ResolveAsync(Guid groupId, IReadOnlyCollection<Guid> memberIds, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<ResolvedLevel>>(
                [.. memberIds.Select(memberId => graded.GetValueOrDefault(memberId) ?? new ResolvedLevel(memberId, 30, LevelSource.Default))]);
    }
}
