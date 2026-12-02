using System.Text.Json;
using Sacou.Modules.Matches.Domain.CourtSessions.PlayerStatistics;
using Sacou.Modules.Matches.Tests.CourtSessions.EventLog;
using Sacou.Modules.Matches.Tests.CourtSessions.Score;
using Sacou.Tests.Golden;
using Xunit;

namespace Sacou.Modules.Matches.Tests.CourtSessions.PlayerStatistics;

/// <summary>Port of <c>match-stats.golden.test.ts</c>, reading the same file. Equal exactly, key order included.</summary>
public sealed class MatchStatsGoldenTests
{
    private const int GoldenCaseCount = 19;

    private static readonly string[] GoldenIds =
    [
        "m1-serve-and-reception-by-the-team-that-served",
        "m2-an-undone-point-shortens-the-run",
        "m3-serving-team-changed-moves-only-later-rallies",
        "m4-free-system-side-out-every-rally-six-rotations",
        "m5-beach-2x2-no-rotation-no-server",
        "m6-5x1-libero-never-serves",
        "m7-6x2-libero-never-serves",
        "m8-beach-4x4-team-of-three",
        "m9-points-by-kind-add-up-to-the-points",
        "m10-answer-of-an-undone-point-counts-nothing",
        "m11-answer-changed-twice-the-last-counts",
        "m12-individual-points-off-no-kinds",
        "m13-manual-end-without-a-rally",
        "m14-points-after-the-last-set-of-a-manual-end",
        "m15-undone-lineup-change-keeps-the-bench-out",
        "m16-open-match-is-null",
        "m17-unknown-match-is-null",
        "m18-run-not-carried-across-sets",
        "m19-active-substitution-plus-minus-only-on-court",
    ];

    private static readonly IReadOnlyList<JsonElement> Cases = GoldenFile.ReadEmbeddedCases("match-stats.json");

    public static TheoryData<string> CaseIds => new(GoldenIds);

    [Fact]
    public void GoldenList_HasTheExactTotal()
    {
        Assert.Equal(GoldenCaseCount, GoldenIds.Length);
    }

    [Fact]
    public void GoldenList_IsTheFile_InOrder()
    {
        Assert.Equal(GoldenIds, Cases.Select(GoldenFile.IdOf));
    }

    [Theory]
    [MemberData(nameof(CaseIds))]
    public void MatchStats_MatchesTheGoldenCase(string id)
    {
        var goldenCase = GoldenFile.SingleCase(Cases, GoldenFile.IdOf, id);
        var timeline = ScoreEventsGolden.RunTimeline(goldenCase);
        Assert.NotNull(timeline);
        var matchId = GoldenFile.Text(goldenCase, "matchId");
        var individualPoints = goldenCase.GetProperty("options").GetProperty("individualPoints").GetBoolean();

        OrderedJsonAssert.Equal(goldenCase.GetProperty("expected"), writer =>
        {
            writer.WriteStartObject();
            if (timeline.IsFailure)
            {
                writer.WriteBoolean("ok", false);
                writer.WriteString("code", timeline.Error.Code.Code);
                writer.WriteString("eventId", timeline.Error.EventId);
            }
            else
            {
                writer.WriteBoolean("ok", true);
                writer.WritePropertyName("matchStats");
                MatchStatsWriter.Write(writer, MatchStatsRules.GetMatchStats(timeline.Value, matchId, individualPoints));
            }

            writer.WriteEndObject();
        }, id);
    }
}

/// <summary>Writes the statistics of a match in the key order of the TypeScript contract.</summary>
internal static class MatchStatsWriter
{
    public static void Write(Utf8JsonWriter writer, MatchStats? stats)
    {
        if (stats is null)
        {
            writer.WriteNullValue();
            return;
        }

        writer.WriteStartObject();
        writer.WriteString("matchId", stats.MatchId);
        writer.WritePropertyName("winner");
        CourtSessionGoldenReader.WriteSide(writer, stats.Winner);
        writer.WriteStartArray("sets");
        foreach (var set in stats.Sets)
        {
            writer.WriteStartObject();
            writer.WriteNumber("pointsA", set.PointsA);
            writer.WriteNumber("pointsB", set.PointsB);
            CourtSessionGoldenReader.WriteTexts(writer, "rallies", set.Rallies.Select(side => side.Code));
            writer.WriteEndObject();
        }

        writer.WriteEndArray();
        writer.WriteStartObject("teams");
        WriteTeam(writer, "a", stats.Teams.A);
        WriteTeam(writer, "b", stats.Teams.B);
        writer.WriteEndObject();
        writer.WriteStartArray("members");
        foreach (var member in stats.Members)
        {
            WriteMember(writer, member);
        }

        writer.WriteEndArray();
        writer.WriteEndObject();
    }

    private static void WriteTeam(Utf8JsonWriter writer, string key, TeamMatchStats team)
    {
        writer.WriteStartObject(key);
        writer.WriteNumber("points", team.Points);
        writer.WriteNumber("longestRun", team.LongestRun);
        WriteTally(writer, "serve", team.Serve);
        WriteTally(writer, "reception", team.Reception);
        writer.WritePropertyName("rotations");
        if (team.Rotations is { } rotations)
        {
            writer.WriteStartArray();
            foreach (var rotation in rotations)
            {
                writer.WriteStartObject();
                writer.WriteNumber("index", rotation.Index);
                writer.WriteNumber("rallies", rotation.Rallies);
                writer.WriteNumber("won", rotation.Won);
                writer.WriteEndObject();
            }

            writer.WriteEndArray();
        }
        else
        {
            writer.WriteNullValue();
        }

        writer.WritePropertyName("pointsByKind");
        if (team.PointsByKind is { } points)
        {
            writer.WriteStartObject();
            WriteCredited(writer, points.Credited);
            writer.WriteNumber("opponentError", points.OpponentError);
            writer.WriteNumber("unattributed", points.Unattributed);
            writer.WriteEndObject();
        }
        else
        {
            writer.WriteNullValue();
        }

        writer.WriteEndObject();
    }

    private static void WriteMember(Utf8JsonWriter writer, MemberMatchStats member)
    {
        writer.WriteStartObject();
        writer.WriteString("memberId", member.MemberId);
        writer.WriteString("side", member.Side.Code);
        writer.WriteBoolean("onCourt", member.OnCourt);
        writer.WriteNumber("plusMinus", member.PlusMinus);
        WriteOptionalNumber(writer, "serves", member.Serves);
        WriteOptionalNumber(writer, "servePointsWon", member.ServePointsWon);
        writer.WritePropertyName("pointsByKind");
        if (member.PointsByKind is { } points)
        {
            writer.WriteStartObject();
            WriteCredited(writer, points);
            writer.WriteEndObject();
        }
        else
        {
            writer.WriteNullValue();
        }

        writer.WriteEndObject();
    }

    private static void WriteTally(Utf8JsonWriter writer, string key, RallyTally tally)
    {
        writer.WriteStartObject(key);
        writer.WriteNumber("rallies", tally.Rallies);
        writer.WriteNumber("won", tally.Won);
        writer.WriteEndObject();
    }

    private static void WriteCredited(Utf8JsonWriter writer, PointsByKind points)
    {
        writer.WriteNumber("attack", points.Attack);
        writer.WriteNumber("block", points.Block);
        writer.WriteNumber("ace", points.Ace);
        writer.WriteNumber("other", points.Other);
    }

    private static void WriteOptionalNumber(Utf8JsonWriter writer, string key, int? value)
    {
        if (value is { } number)
        {
            writer.WriteNumber(key, number);
        }
        else
        {
            writer.WriteNull(key);
        }
    }
}
