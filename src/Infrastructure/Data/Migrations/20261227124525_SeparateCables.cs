using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Canon.Projects.Infrastructure.Data.Migrations;

/// <inheritdoc />
public partial class _20261227124525_SeparateCables : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.RenameColumn(
            name: "Cables",
            table: "Sites",
            newName: "PowerCable");

        migrationBuilder.AddColumn<string>(
            name: "EarthingCable",
            table: "Sites",
            type: "TEXT",
            maxLength: 20,
            nullable: false,
            defaultValue: "NotChecked");

        // One answer covered both cables until now, so each of them starts from it.
        migrationBuilder.Sql("UPDATE Sites SET EarthingCable = PowerCable;");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            UPDATE Sites SET PowerCable = CASE
                WHEN PowerCable = 'NotFound' OR EarthingCable = 'NotFound' THEN 'NotFound'
                WHEN PowerCable = 'Found' AND EarthingCable = 'Found' THEN 'Found'
                ELSE 'NotChecked' END;
            """);

        migrationBuilder.DropColumn(
            name: "EarthingCable",
            table: "Sites");

        migrationBuilder.RenameColumn(
            name: "PowerCable",
            table: "Sites",
            newName: "Cables");
    }
}
