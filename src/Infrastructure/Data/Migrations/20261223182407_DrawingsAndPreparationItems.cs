using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Canon.Projects.Infrastructure.Data.Migrations;

/// <inheritdoc />
public partial class _20261223182407_DrawingsAndPreparationItems : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // The inspection now asks one question about both cables: there, or not when either is missing.
        // Before the table is rebuilt for the other changes, so that it still holds both answers.
        migrationBuilder.RenameColumn(
            name: "PowerCable",
            table: "Sites",
            newName: "Cables");

        migrationBuilder.Sql("""
            UPDATE Sites SET Cables = CASE
                WHEN Cables = 'Missing' OR EarthCable = 'Missing' THEN 'NotFound'
                WHEN Cables = 'Accepted' AND EarthCable = 'Accepted' THEN 'Found'
                ELSE 'NotChecked' END;
            """);

        migrationBuilder.DropColumn(
            name: "EarthCable",
            table: "Sites");

        migrationBuilder.AddColumn<string>(
            name: "Storage",
            table: "Sites",
            type: "TEXT",
            maxLength: 20,
            nullable: false,
            defaultValue: "NotChecked");

        migrationBuilder.AddColumn<string>(
            name: "StructuralChanges",
            table: "Sites",
            type: "TEXT",
            maxLength: 20,
            nullable: false,
            defaultValue: "NotChecked");

        migrationBuilder.AlterColumn<Guid>(
            name: "ContractorId",
            table: "Sites",
            type: "TEXT",
            nullable: true,
            oldClrType: typeof(Guid),
            oldType: "TEXT");

        migrationBuilder.AddColumn<string>(
            name: "CableNotes",
            table: "Sites",
            type: "TEXT",
            maxLength: 300,
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "DeskDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "EcgDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "EstimateNumber",
            table: "Sites",
            type: "TEXT",
            maxLength: 100,
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "EstimateSubmittedOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "ExecutiveDrawing",
            table: "Sites",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<DateOnly>(
            name: "HospitalApprovedOn",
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

        migrationBuilder.AddColumn<bool>(
            name: "PreliminaryDrawing",
            table: "Sites",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<DateOnly>(
            name: "RadiologyApprovedOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "SiteFinishedOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "SiteReceivedOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "StorageOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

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

        migrationBuilder.AddColumn<DateOnly>(
            name: "WorksStartedOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.RenameColumn(
            name: "Cables",
            table: "Sites",
            newName: "PowerCable");

        migrationBuilder.Sql("UPDATE Sites SET PowerCable = CASE PowerCable WHEN 'NotFound' THEN 'Missing' WHEN 'Found' THEN 'Accepted' ELSE 'NotChecked' END;");

        migrationBuilder.AddColumn<string>(
            name: "EarthCable",
            table: "Sites",
            type: "TEXT",
            maxLength: 20,
            nullable: false,
            defaultValue: "NotChecked");

        migrationBuilder.DropColumn(
            name: "Storage",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "StructuralChanges",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "CableNotes",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "DeskDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "EcgDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "EstimateNumber",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "EstimateSubmittedOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "ExecutiveDrawing",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "HospitalApprovedOn",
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
            name: "PreliminaryDrawing",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "RadiologyApprovedOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "SiteFinishedOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "SiteReceivedOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "StorageOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "UpsDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "VitreaDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "WorksStartedOn",
            table: "Sites");

        migrationBuilder.AlterColumn<Guid>(
            name: "ContractorId",
            table: "Sites",
            type: "TEXT",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
            oldClrType: typeof(Guid),
            oldType: "TEXT",
            oldNullable: true);
    }
}
