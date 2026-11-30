using System.Text.RegularExpressions;

namespace Sacou.Architecture.Tests;

/// <summary>
/// Criterion 29 of E6.10 (door 3, ADR 0089): a deleted group is a missing group for every read, by the EF query filter of
/// <c>GroupRow</c> and <c>MemberRow</c>. Two things step around that filter: <c>IgnoreQueryFilters()</c> and raw SQL that
/// reads <c>groups.groups</c> or <c>groups.members</c>. Each use is listed here by file and method, by hand; a new one fails
/// until a reviewer adds it, with the reason, to <see cref="Allowed"/>. It matches text, so it is an alarm against a slip.
/// </summary>
internal static partial class DeletedGroupReadRules
{
    private const string LineCommentStart = "//";

    /// <summary>
    /// The closed list, one entry per use: the account erasure (locks and reads the deleted groups on purpose), the
    /// person's own memberships (the export and the card), the aggregate a lock already took, and the lock itself.
    /// </summary>
    internal static readonly IReadOnlyList<string> Allowed =
    [
        // The plain lock, which filters by hand (deleted_at IS NULL), and the account erasure's lock (door 2).
        "Groups/Infrastructure/GroupRowLock.cs: TryLockAsync",
        "Groups/Infrastructure/GroupRowLock.cs: TryLockIncludingDeletedAsync",

        // The settings row of a group made before the settings, written under the lock of the live group.
        "Groups/Infrastructure/PostgresGroupSettingsStore.cs: EnsureRowAsync",

        // The export and the card: every membership, with the mark of the deletion (members and groups).
        "Groups/Infrastructure/PostgresGroupStore.Account.cs: ListMembershipsOfUserAsync",
        "Groups/Infrastructure/PostgresGroupStore.Account.cs: ListMembershipsOfUserAsync",

        // The account erasure: the groups to lock and the check for a group joined meanwhile.
        "Groups/Infrastructure/PostgresGroupStore.Account.cs: JoinedMeanwhileAsync",
        "Groups/Infrastructure/PostgresGroupStore.Account.cs: LockGroupsOfAsync",

        // The aggregate of a group the transaction already locked (group and members).
        "Groups/Infrastructure/PostgresGroupStore.cs: LoadLockedAsync",
        "Groups/Infrastructure/PostgresGroupStore.cs: LoadLockedAsync",
    ];

    /// <summary>Every use in the modules, as <c>file: method</c>, in file order; build output and migrations aside.</summary>
    internal static IReadOnlyList<string> UsesIn(string modulesDirectory) =>
        [.. from file in Directory.EnumerateFiles(modulesDirectory, "*.cs", SearchOption.AllDirectories)
            let relative = Path.GetRelativePath(modulesDirectory, file).Replace(Path.DirectorySeparatorChar, '/')
            where !relative.Split('/').Any(folder => folder is "bin" or "obj" or "Migrations")
            orderby relative
            from use in Uses(relative, File.ReadAllLines(file))
            select use];

    /// <summary>The uses in one source, each named by the nearest method declared above it.</summary>
    internal static IReadOnlyList<string> Uses(string file, IReadOnlyList<string> lines)
    {
        var uses = new List<string>();
        var method = "(no method)";
        foreach (var line in lines)
        {
            var code = line.TrimStart().StartsWith(LineCommentStart, StringComparison.Ordinal) ? string.Empty : line;
            if (MethodDeclaration().Match(code) is { Success: true } declared)
            {
                method = declared.Groups[1].Value;
            }

            if (code.Contains("IgnoreQueryFilters(", StringComparison.Ordinal) || RawGroupsRead().IsMatch(code))
            {
                uses.Add($"{file}: {method}");
            }
        }

        return uses;
    }

    /// <summary>The uses missing from the closed list, and the entries of the list no longer used.</summary>
    internal static IReadOnlyList<string> Violations(IReadOnlyList<string> uses)
    {
        var expected = Allowed.Order(StringComparer.Ordinal).ToList();
        var found = uses.Order(StringComparer.Ordinal).ToList();
        return
        [
            .. Difference(found, expected).Select(use => $"not on the closed list: {use}"),
            .. Difference(expected, found).Select(use => $"on the list but not used: {use}"),
        ];
    }

    /// <summary><paramref name="left"/> minus <paramref name="right"/>, counting repeats.</summary>
    private static List<string> Difference(List<string> left, List<string> right)
    {
        var rest = right.ToList();
        var missing = new List<string>();
        foreach (var item in left)
        {
            if (!rest.Remove(item))
            {
                missing.Add(item);
            }
        }

        return missing;
    }

    [GeneratedRegex(@"^\s*(?:public|private|internal|protected)\b[^=;]*?\b(\w+)\s*\(", RegexOptions.CultureInvariant)]
    private static partial Regex MethodDeclaration();

    // Known limit: the files are read one line at a time, so a raw SQL with the FROM (or JOIN) on one line and
    // groups.members (or groups.groups) on the next is not caught; such a read needs a reviewer's eye.
    [GeneratedRegex(@"\b(?:from|join)\s+""?groups""?\s*\.\s*""?(?:groups|members)\b", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase)]
    private static partial Regex RawGroupsRead();
}
