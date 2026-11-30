using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sacou.Modules.Groups.Infrastructure.Migrations
{
    /// <inheritdoc />
    internal partial class AddGroupDeletion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "deleted_at",
                schema: "groups",
                table: "groups",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "deleted_by_member_id",
                schema: "groups",
                table: "groups",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_groups_deleted",
                schema: "groups",
                table: "groups",
                sql: "(deleted_at IS NULL) = (deleted_by_member_id IS NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_groups_deleted",
                schema: "groups",
                table: "groups");

            migrationBuilder.DropColumn(
                name: "deleted_at",
                schema: "groups",
                table: "groups");

            migrationBuilder.DropColumn(
                name: "deleted_by_member_id",
                schema: "groups",
                table: "groups");
        }
    }
}
