// Quick console app to clear rate limit data from online database
// Usage: 
// 1. Create a new console app: dotnet new console -n ClearRateLimit
// 2. Add package: dotnet add package Microsoft.Data.SqlClient
// 3. Replace Program.cs with this code
// 4. Update the connection string
// 5. Run: dotnet run

using Microsoft.Data.SqlClient;

var connectionString = "YOUR_CONNECTION_STRING_HERE"; // Update this!

try
{
    using var connection = new SqlConnection(connectionString);
    await connection.OpenAsync();
    
    Console.WriteLine("Connected to database...");
    
    using var command = new SqlCommand("DELETE FROM dbo.Login_Attempt_States", connection);
    var rowsAffected = await command.ExecuteNonQueryAsync();
    
    Console.WriteLine($"✅ Success! Cleared {rowsAffected} rate limit records.");
    Console.WriteLine("You can now login without any delays.");
}
catch (Exception ex)
{
    Console.WriteLine($"❌ Error: {ex.Message}");
}
