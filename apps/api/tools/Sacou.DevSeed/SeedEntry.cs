using Npgsql;

namespace Sacou.DevSeed;

// Seed data for the emulator checks. Development only; see SeedGuard and docs/operacao/teste-no-emulador.md.
//   dotnet run --project apps/api/tools/Sacou.DevSeed -- [--uid <firebase uid> | --latest]
internal static class SeedEntry
{
    private const string EnvironmentVariable = "ASPNETCORE_ENVIRONMENT";
    private const string ConnectionVariable = "ConnectionStrings__Sacou";
    private const int Done = 0;
    private const int Refused = 2;
    private const int Failed = 1;

    private static async Task<int> Main(string[] args)
    {
        var environment = Environment.GetEnvironmentVariable(EnvironmentVariable);
        var connectionString = Environment.GetEnvironmentVariable(ConnectionVariable);
        if (SeedGuard.Refusal(environment, connectionString) is { } refusal)
        {
            await Console.Error.WriteLineAsync($"seed: refused: {refusal}");
            return Refused;
        }

        try
        {
            var subject = ArgumentValue(args, "--uid") ?? await LatestSubjectAsync(connectionString!);
            if (subject is null)
            {
                await Console.Error.WriteLineAsync("seed: no account yet: sign in on the app first, or pass --uid <firebase uid>");
                return Failed;
            }

            await using var api = new SeedApi(connectionString!);
            await api.MigrateAsync();
            var seeder = new Seeder(api, subject, Console.Out);
            if (await seeder.AlreadySeededAsync())
            {
                await Console.Error.WriteLineAsync($"seed: this account already has the group \"{Seeder.MainGroupName}\"; recreate the database to run again");
                return Failed;
            }

            await seeder.RunAsync();
            return Done;
        }
        catch (NpgsqlException)
        {
            await Console.Error.WriteLineAsync("seed: the database is not reachable or not migrated: start the local API once first");
            return Failed;
        }
        catch (SeedRefusedException refused)
        {
            await Console.Error.WriteLineAsync($"seed: failed: {refused.Message}");
            return Failed;
        }
        catch (Exception)
        {
            await Console.Error.WriteLineAsync("seed: failed unexpectedly");
            return Failed;
        }
    }

    private static string? ArgumentValue(string[] arguments, string name)
    {
        var index = Array.IndexOf(arguments, name);
        return index >= 0 && index + 1 < arguments.Length ? arguments[index + 1] : null;
    }

    private static async Task<string?> LatestSubjectAsync(string connectionString)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var select = new NpgsqlCommand("SELECT firebase_uid FROM identity.users ORDER BY created_at DESC LIMIT 1", connection);
        return await select.ExecuteScalarAsync() as string;
    }
}
