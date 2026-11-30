using Sacou.Modules.Groups.Contracts;

namespace Sacou.Modules.Sessions.Tests;

/// <summary>The Groups' directory with one answer for every group: a name, or null for a group that is missing or deleted.</summary>
internal sealed class GroupDirectoryStub(string? name) : IGroupDirectory
{
    public const string AnyName = "Racha";

    public int Lookups { get; private set; }

    public static GroupDirectoryStub Live() => new(AnyName);

    public static GroupDirectoryStub Missing() => new(null);

    public Task<string?> FindNameAsync(Guid groupId, CancellationToken cancellationToken)
    {
        Lookups++;
        return Task.FromResult(name);
    }
}
