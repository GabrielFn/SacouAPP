using Sacou.Api.Configuration;

namespace Sacou.Api.Operations;

/// <summary>
/// A one-off operation the API's own binary runs instead of the server (E6.3, door 1): the services are built, the
/// command runs and the process exits with its code. No port is opened and no route is mapped.
/// </summary>
public interface IOperationCommand
{
    /// <summary>The process exit code. <paramref name="output"/> gets one line, only numbers and codes.</summary>
    Task<int> RunAsync(IServiceProvider services, TextWriter output, CancellationToken cancellationToken);
}

/// <summary>
/// Picks the command from the container's arguments. The Cloud Run service passes none, so it always starts the server;
/// only someone who runs the image by hand, with the database URL, reaches a command.
/// </summary>
public static class OperationCommands
{
    /// <summary>The usage problem of a command run with no database URL.</summary>
    internal const string MissingDatabaseUrl = "missing " + DatabaseUrl.EnvironmentVariable;

    /// <summary>Whether the database URL reached the configuration: every command needs it, before any connection.</summary>
    internal static bool HasDatabaseUrl(IConfiguration configuration) =>
        !string.IsNullOrWhiteSpace(configuration[DatabaseConnectionSetup.ConnectionStringKey]);

    /// <summary>The command named, with the exact name and case, by the first argument; null starts the server.</summary>
    public static IOperationCommand? TryMatch(IReadOnlyList<string> args)
    {
        ArgumentNullException.ThrowIfNull(args);
        if (args.Count == 0)
        {
            return null;
        }

        IReadOnlyList<string> rest = [.. args.Skip(1)];
        return args[0] switch
        {
            ReapplyDeletionsCommand.Name => new ReapplyDeletionsCommand(rest),
            DeleteAccountCommand.Name => new DeleteAccountCommand(rest),
            _ => null,
        };
    }
}
