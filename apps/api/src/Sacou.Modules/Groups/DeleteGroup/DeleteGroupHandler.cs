using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.Logging;
using Sacou.Modules.Groups.Access;
using Sacou.Modules.Groups.Infrastructure;

namespace Sacou.Modules.Groups.DeleteGroup;

/// <summary>
/// The deletion runs as every member write (ADR 0040, D8): <see cref="Domain.Groups.Group.Delete"/> on the aggregate
/// loaded under the group lock, so an admin demoted after the access filter loses. One log line when it worked, without
/// the group, the member, the person or any name (test L1).
/// </summary>
internal sealed partial class DeleteGroupHandler(IGroupStore store, TimeProvider time, ILogger<DeleteGroupHandler> logger)
{
    public Task<Results<NoContent, ProblemHttpResult>> HandleAsync(HttpContext context, CancellationToken cancellationToken) =>
        GroupWrite.ExecuteAsync(
            context,
            store,
            (group, actor) => group.Delete(actor, time.GetUtcNow()),
            () =>
            {
                GroupDeleted(logger);
                return TypedResults.NoContent();
            },
            cancellationToken);

    [LoggerMessage(Level = LogLevel.Information, Message = "Group deleted.")]
    private static partial void GroupDeleted(ILogger logger);
}
