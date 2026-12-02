using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sacou.Modules.Stats.Infrastructure.Migrations
{
    /// <inheritdoc />
    internal partial class AddMemberMatchDetail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "attributed_team_points_on_court",
                schema: "stats",
                table: "round_member_stats",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "serve_points_won",
                schema: "stats",
                table: "round_member_stats",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "serves",
                schema: "stats",
                table: "round_member_stats",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "team_points_on_court",
                schema: "stats",
                table: "round_member_stats",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddCheckConstraint(
                name: "ck_round_member_stats_coverage",
                schema: "stats",
                table: "round_member_stats",
                sql: "attributed_team_points_on_court >= 0 AND attributed_team_points_on_court <= team_points_on_court");

            migrationBuilder.AddCheckConstraint(
                name: "ck_round_member_stats_serves",
                schema: "stats",
                table: "round_member_stats",
                sql: "serve_points_won >= 0 AND serve_points_won <= serves");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_round_member_stats_coverage",
                schema: "stats",
                table: "round_member_stats");

            migrationBuilder.DropCheckConstraint(
                name: "ck_round_member_stats_serves",
                schema: "stats",
                table: "round_member_stats");

            migrationBuilder.DropColumn(
                name: "attributed_team_points_on_court",
                schema: "stats",
                table: "round_member_stats");

            migrationBuilder.DropColumn(
                name: "serve_points_won",
                schema: "stats",
                table: "round_member_stats");

            migrationBuilder.DropColumn(
                name: "serves",
                schema: "stats",
                table: "round_member_stats");

            migrationBuilder.DropColumn(
                name: "team_points_on_court",
                schema: "stats",
                table: "round_member_stats");
        }
    }
}
