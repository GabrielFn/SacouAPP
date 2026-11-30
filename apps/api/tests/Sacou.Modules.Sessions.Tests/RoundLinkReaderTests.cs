using Sacou.Modules.Sessions.Domain.Rounds;
using Sacou.Modules.Sessions.RoundLinks;
using Xunit;

namespace Sacou.Modules.Sessions.Tests;

/// <summary>Case 2 of the E3.12 plan: a malformed code costs no query, and gets the answer of a code that found nothing.</summary>
public sealed class RoundLinkReaderTests
{
    [Theory]
    [InlineData("K7fQ2xAbCdEfGhIjKlMn-")]
    [InlineData("K7fQ2xAbCdEfGhIjKlMn+_")]
    [InlineData(null)]
    public async Task MalformedCode_IsRefused_WithoutAQuery(string? code)
    {
        var store = new CountingStore();

        var found = await new RoundLinkReader(store, GroupDirectoryStub.Live()).FindAsync(code, TestContext.Current.CancellationToken);

        Assert.Equal(RoundErrors.RoundLinkInvalid, found.Error);
        Assert.Equal(0, store.Lookups);
    }

    [Fact]
    public async Task WellFormedCodeOfNoRound_IsTheSameRefusal_AfterOneQuery()
    {
        var store = new CountingStore();

        var found = await new RoundLinkReader(store, GroupDirectoryStub.Live()).FindAsync("AAAAAAAAAAAAAAAAAAAAAA", TestContext.Current.CancellationToken);

        Assert.Equal(RoundErrors.RoundLinkInvalid, found.Error);
        Assert.Equal(1, store.Lookups);
    }

    /// <summary>E6.10, criterion 20: the round of a deleted group gets the refusal of a code that found nothing.</summary>
    [Fact]
    public async Task RoundOfAGroupTheGroupsNoLongerKnows_IsTheSameRefusal()
    {
        var groups = GroupDirectoryStub.Missing();

        var found = await new RoundLinkReader(new FoundStore(), groups).FindAsync("AAAAAAAAAAAAAAAAAAAAAA", TestContext.Current.CancellationToken);

        Assert.Equal(RoundErrors.RoundLinkInvalid, found.Error);
        Assert.Equal(1, groups.Lookups);
    }

    [Fact]
    public async Task RoundOfALiveGroup_IsFound()
    {
        var found = await new RoundLinkReader(new FoundStore(), GroupDirectoryStub.Live()).FindAsync("AAAAAAAAAAAAAAAAAAAAAA", TestContext.Current.CancellationToken);

        Assert.True(found.IsSuccess);
    }

    private sealed class FoundStore : UnsupportedRoundStore
    {
        public override Task<Round?> FindByLinkCodeAsync(RoundLinkCode code, CancellationToken cancellationToken) =>
            Task.FromResult<Round?>(RoundFixture.NewRound());
    }

    private sealed class CountingStore : UnsupportedRoundStore
    {
        public int Lookups { get; private set; }

        public override Task<Round?> FindByLinkCodeAsync(RoundLinkCode code, CancellationToken cancellationToken)
        {
            Lookups++;
            return Task.FromResult<Round?>(null);
        }
    }
}
