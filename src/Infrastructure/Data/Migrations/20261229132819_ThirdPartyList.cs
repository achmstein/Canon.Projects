using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Canon.Projects.Infrastructure.Data.Migrations;

/// <inheritdoc />
public partial class _20261229132819_ThirdPartyList : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "ThirdParty",
            table: "Sites",
            type: "TEXT",
            nullable: false,
            defaultValue: "[]");

        // What a site had chosen becomes its list. The days are no longer kept: an item is there or not.
        migrationBuilder.Sql("""
            UPDATE Sites SET ThirdParty = '[' || rtrim(
                CASE WHEN NeedsEcg THEN '"ECG",' ELSE '' END ||
                CASE WHEN NeedsUps THEN '"UPS",' ELSE '' END ||
                CASE WHEN NeedsInjector THEN '"Injector",' ELSE '' END ||
                CASE WHEN NeedsVitrea THEN '"Vitrea",' ELSE '' END, ',') || ']';
            """);

        migrationBuilder.DropColumn(
            name: "EcgDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "InjectorDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "NeedsEcg",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "NeedsInjector",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "NeedsUps",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "NeedsVitrea",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "UpsDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "VitreaDoneOn",
            table: "Sites");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateOnly>(
            name: "EcgDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "InjectorDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "NeedsEcg",
            table: "Sites",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<bool>(
            name: "NeedsInjector",
            table: "Sites",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<bool>(
            name: "NeedsUps",
            table: "Sites",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<bool>(
            name: "NeedsVitrea",
            table: "Sites",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<DateOnly>(
            name: "UpsDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "VitreaDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        // Any other item, and the days, cannot be put back.
        migrationBuilder.Sql("""
            UPDATE Sites SET
                NeedsEcg = instr(ThirdParty, '"ECG"') > 0, NeedsUps = instr(ThirdParty, '"UPS"') > 0,
                NeedsInjector = instr(ThirdParty, '"Injector"') > 0, NeedsVitrea = instr(ThirdParty, '"Vitrea"') > 0;
            """);

        migrationBuilder.DropColumn(
            name: "ThirdParty",
            table: "Sites");
    }
}
