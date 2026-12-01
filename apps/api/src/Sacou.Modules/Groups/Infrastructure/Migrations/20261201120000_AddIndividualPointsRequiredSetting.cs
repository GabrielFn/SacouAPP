using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sacou.Modules.Groups.Infrastructure.Migrations
{
    /// <summary>
    /// R105 S6 adds the <c>individualPointsRequired</c> leaf to the <c>mvp</c> block of the catalog. A group
    /// document saved before it would be refused as <c>settings.missing-field</c>; a saved template would be read
    /// without it. Each one gets the default of the catalog (<c>false</c>), keeping the leaf when it already has one.
    /// The <c>schemaVersion</c> does not change: the leaf is new. Data only, so the schema and the model snapshot
    /// stay as they were (same shape as <see cref="AddQueueExitModeSettings"/>).
    /// </summary>
    [DbContext(typeof(GroupsDbContext))]
    [Migration("20261201120000_AddIndividualPointsRequiredSetting")]
    internal sealed class AddIndividualPointsRequiredSetting : Migration
    {
        private const string MvpDefaults = "'{\"individualPointsRequired\": false}'::jsonb";

        private const string MvpLeaf = "'individualPointsRequired'";

        private static readonly string[] Tables = ["group_settings", "saved_templates"];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            foreach (var table in Tables)
            {
                migrationBuilder.Sql(
                    $"UPDATE groups.{table} SET settings = jsonb_set(settings, '{{mvp}}', {MvpDefaults} || (settings -> 'mvp')) "
                    + "WHERE jsonb_typeof(settings -> 'mvp') = 'object';");
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            foreach (var table in Tables)
            {
                migrationBuilder.Sql(
                    $"UPDATE groups.{table} SET settings = jsonb_set(settings, '{{mvp}}', (settings -> 'mvp') - {MvpLeaf}) "
                    + "WHERE jsonb_typeof(settings -> 'mvp') = 'object';");
            }
        }
    }
}
