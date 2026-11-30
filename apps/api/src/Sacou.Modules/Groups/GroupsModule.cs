using Sacou.Modules.Groups.AddGuest;
using Sacou.Modules.Groups.CorrectGuest;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Sacou.Modules.Groups.AcceptInvite;
using Sacou.Modules.Groups.AccountData;
using Sacou.Modules.Groups.ApplyTemplate;
using Sacou.Modules.Groups.Access;
using Sacou.Modules.Groups.ChangeMemberRole;
using Sacou.Modules.Groups.ChangeMemberType;
using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Groups.CreateGroup;
using Sacou.Modules.Groups.CreateInvite;
using Sacou.Modules.Groups.DeleteGroup;
using Sacou.Modules.Groups.DeleteSavedTemplate;
using Sacou.Modules.Groups.GetGroup;
using Sacou.Modules.Groups.GetGroupSettings;
using Sacou.Modules.Groups.Infrastructure;
using Sacou.Modules.Groups.Infrastructure.InviteTokens;
using Sacou.Modules.Groups.LeaveGroup;
using Sacou.Modules.Groups.ListInvites;
using Sacou.Modules.Groups.ListMemberLevels;
using Sacou.Modules.Groups.ListSavedTemplates;
using Sacou.Modules.Groups.ListMembers;
using Sacou.Modules.Groups.ListMyGroups;
using Sacou.Modules.Groups.Metrics;
using Sacou.Modules.Groups.PreviewInvite;
using Sacou.Modules.Groups.RemoveMember;
using Sacou.Modules.Groups.RenameGroup;
using Sacou.Modules.Groups.ReportContent;
using Sacou.Modules.Groups.RevokeInvite;
using Sacou.Modules.Groups.SaveTemplate;
using Sacou.Modules.Groups.SetMemberLevel;
using Sacou.Modules.Groups.SetMemberLevels;
using Sacou.Modules.Groups.UpdateGroupSettings;
using Sacou.Modules.Identity.Contracts;

namespace Sacou.Modules.Groups;

/// <summary>Groups, members and roles, in the <c>groups</c> schema, with per-group authorization (ADR 0040).</summary>
public static class GroupsModule
{
    public static IServiceCollection AddGroupsModule(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        services.TryAddSingleton(TimeProvider.System);
        services.AddGroupsDatabase(configuration);
        services.AddScoped<CreateGroupHandler>();
        services.AddScoped<CreateInviteHandler>();
        services.AddScoped<PreviewInviteHandler>();
        services.AddScoped<AcceptInviteHandler>();
        services.AddScoped<UpdateGroupSettingsHandler>();
        services.AddScoped<ApplyTemplateHandler>();
        services.AddScoped<SaveTemplateHandler>();
        services.AddScoped<SetMemberLevelsHandler>();
        services.AddScoped<AddGuestHandler>();
        services.AddScoped<ReportContentHandler>();
        services.AddScoped<DeleteGroupHandler>();
        services.AddSingleton<IInviteTokenGenerator, RandomInviteTokenGenerator>();
        services.AddScoped<IGroupMembership, StoreGroupMembership>();
        services.AddScoped<IGroupJoining, StoreGroupJoining>();
        services.AddScoped<IGroupDirectory, StoreGroupDirectory>();
        // The account behind a member, for the Notifications (E3.11, ADR 0069, D4).
        services.AddScoped<IMemberAccounts, StoreMemberAccounts>();
        services.AddScoped<IRoundListNames, StoreRoundListNames>();
        services.AddScoped<IGroupSettingsReader, StoreGroupSettingsReader>();
        services.AddScoped<IMemberLevels, StoreMemberLevels>();
        // The memberships of the person with the name and modality of each group, for their own stats (E3.9).
        services.AddScoped<IUserMemberships, StoreUserMemberships>();
        // The person's own data, for the Identity routes of E3.16 (ADR 0056, D6): Groups implements the Identity ports.
        services.AddScoped<IAccountExportSection, GroupsExportSection>();
        services.AddScoped<IAccountDeletionBlockers, GroupsDeletionBlockers>();
        services.AddScoped<IAccountErasure, GroupsAccountErasure>();
        // The operator's dashboard (E7.2, ADR 0085, D2).
        services.AddScoped<IGroupsMetrics, PostgresGroupsMetrics>();
        return services;
    }

    /// <summary>
    /// Routes outside the group filter: create and list mine, and preview and accept an invite. Every route with a group id goes through
    /// <see cref="GroupRouteExtensions.MapGroupRoutes"/>, guarded by a test over the whole API.
    /// </summary>
    public static IEndpointRouteBuilder MapGroupsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapCreateGroup().MapListMyGroups().MapPreviewInvite().MapAcceptInvite();
        endpoints.MapGroupRoutes()
            .MapGetGroup()
            .MapRenameGroup()
            .MapListMembers()
            .MapChangeMemberRole()
            .MapChangeMemberType()
            .MapRemoveMember()
            .MapLeaveGroup()
            .MapCreateInvite()
            .MapListInvites()
            .MapRevokeInvite()
            .MapGetGroupSettings()
            .MapUpdateGroupSettings()
            .MapApplyTemplate()
            .MapListSavedTemplates()
            .MapSaveTemplate()
            .MapDeleteSavedTemplate()
            .MapListMemberLevels()
            .MapSetMemberLevel()
            .MapSetMemberLevels()
            .MapAddGuest()
            .MapCorrectGuest()
            .MapReportContent()
            .MapDeleteGroup();
        return endpoints;
    }

    /// <summary>Applies the Groups migrations. The API calls it after the Identity ones.</summary>
    public static Task MigrateAsync(IServiceProvider services, CancellationToken cancellationToken = default) =>
        GroupsDatabase.MigrateAsync(services, cancellationToken);

    /// <summary>Whether the Groups migrations applied are exactly this build's (E6.9): never migrates.</summary>
    public static Task<bool> MigrationsMatchAsync(IServiceProvider services, CancellationToken cancellationToken = default) =>
        MigrationHistory.MatchesAsync<GroupsDbContext>(services, cancellationToken);
}
