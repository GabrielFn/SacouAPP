using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sacou.Modules.Groups.Infrastructure.Migrations
{
    /// <inheritdoc />
    internal partial class AddInviteMemberType : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "member_type",
                schema: "groups",
                table: "invites",
                type: "text",
                nullable: false,
                defaultValue: "drop_in");

            migrationBuilder.AddCheckConstraint(
                name: "ck_invites_member_type",
                schema: "groups",
                table: "invites",
                sql: "member_type IN ('drop_in', 'regular')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_invites_member_type",
                schema: "groups",
                table: "invites");

            migrationBuilder.DropColumn(
                name: "member_type",
                schema: "groups",
                table: "invites");
        }
    }
}
