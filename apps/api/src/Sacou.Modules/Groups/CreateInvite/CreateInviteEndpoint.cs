using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.Net.Http.Headers;
using Sacou.Http;
using Sacou.Http.RateLimiting;
using Sacou.Modules.Groups.Access;
using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Groups.Domain.Permissions;

namespace Sacou.Modules.Groups.CreateInvite;

/// <summary>
/// <c>POST /v1/groups/{groupId}/invites</c> with an optional <c>{ memberType }</c> (none means avulso, so the app that
/// sends no body keeps working; ADR 0090, door 2): 201 <c>{ inviteId, token, expiresAt, memberType }</c>, the one time
/// the token leaves the API (ADR 0040, D10). No <c>Location</c> (there is no route that shows one invite), and
/// <c>Cache-Control: no-store</c>, so no cache along the way keeps the token.
/// </summary>
internal static class CreateInviteEndpoint
{
    public const string Name = "CreateGroupInvite";
    public const string Route = "/invites";

    private const string NoStore = "no-store";

    public static RouteGroupBuilder MapCreateInvite(this RouteGroupBuilder group)
    {
        group.MapPost(Route, HandleAsync).WithName(Name).RequireRateLimiting(RateLimitPolicies.InviteCreate).RequireGroupPermission(GroupPermission.ManageInvites)
            .ProducesProblem(StatusCodes.Status400BadRequest).ProducesProblem(StatusCodes.Status409Conflict);
        return group;
    }

    private static async Task<Results<Created<CreateInviteResponse>, ProblemHttpResult>> HandleAsync(
        CreateInviteRequest? request, HttpContext context, CreateInviteHandler handler, CancellationToken cancellationToken)
    {
        var created = await handler.HandleAsync(context.GroupAccess(), request?.MemberType ?? CreateInviteRequest.DefaultType, cancellationToken).ConfigureAwait(false);
        context.Response.Headers[HeaderNames.CacheControl] = NoStore;
        return created.ToHttpResult(body => TypedResults.Created((string?)null, body));
    }
}

/// <summary>
/// The type whoever comes in through the link gets. Missing means avulso; <c>null</c>, a number, an unknown value or
/// another field is a 400 (ADR 0039).
/// </summary>
internal sealed record CreateInviteRequest(MemberType MemberType = CreateInviteRequest.DefaultType)
{
    public const MemberType DefaultType = MemberType.DropIn;
}
