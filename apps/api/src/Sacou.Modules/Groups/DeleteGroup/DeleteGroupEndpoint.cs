using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Sacou.Modules.Groups.Access;
using Sacou.Modules.Groups.Domain.Permissions;

namespace Sacou.Modules.Groups.DeleteGroup;

/// <summary>
/// <c>DELETE /v1/groups/{groupId}</c>: 204 (E6.10). Only the admin; the co-admin, the scorekeeper and the player get 403
/// <c>groups.forbidden</c>, and whoever is not an active member of a live group gets 404 <c>groups.group-not-found</c>,
/// the same as a group deleted before. No body: typing the group's name is the app's confirmation (door 4 of the plan).
/// </summary>
internal static class DeleteGroupEndpoint
{
    public const string Name = "DeleteGroup";

    public static RouteGroupBuilder MapDeleteGroup(this RouteGroupBuilder group)
    {
        group.MapDelete(string.Empty, HandleAsync).WithName(Name).RequireGroupPermission(GroupPermission.DeleteGroup);
        return group;
    }

    private static Task<Results<NoContent, ProblemHttpResult>> HandleAsync(
        HttpContext context, DeleteGroupHandler handler, CancellationToken cancellationToken) =>
        handler.HandleAsync(context, cancellationToken);
}
