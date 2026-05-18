using IT15_Backend.Data;
using IT15_Backend.Models;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

namespace IT15_Backend.Services
{
    public interface ILoginRateLimitService
    {
        Task<(bool IsLocked, int? SecondsRemaining, bool IsHardLocked)> CheckLockStatusAsync(string email);
        Task RecordFailedAttemptAsync(string email);
        Task ResetAttemptsAsync(string email);
        Task<string> GenerateUnlockCodeAsync(string email);
        Task<(bool Success, string Message)> ValidateUnlockCodeAsync(string email, string code);
    }

    public class LoginRateLimitService : ILoginRateLimitService
    {
        private readonly AppDbContext _context;
        private readonly ILogger<LoginRateLimitService> _logger;
        private const int FIRST_LOCKOUT_ATTEMPTS = 5;
        private const int FIRST_LOCKOUT_DURATION_SECONDS = 60; // 1 minute
        private const int HARD_LOCK_ATTEMPTS = 10; // 5 + 5 more after first lockout
        private const int UNLOCK_CODE_EXPIRY_MINUTES = 10;
        private const int MAX_UNLOCK_CODE_ATTEMPTS = 3;

        public LoginRateLimitService(AppDbContext context, ILogger<LoginRateLimitService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<(bool IsLocked, int? SecondsRemaining, bool IsHardLocked)> CheckLockStatusAsync(string email)
        {
            var attempt = await _context.LoginAttempts
                .FirstOrDefaultAsync(a => a.Email.ToLower() == email.ToLower());

            if (attempt == null)
            {
                return (false, null, false);
            }

            // Check hard lock (requires unlock code)
            if (attempt.HardLocked)
            {
                _logger.LogWarning("Hard lock active for email: {Email}", email);
                return (true, null, true);
            }

            // Check first lockout (1 minute timer)
            if (attempt.FailedAttempts >= FIRST_LOCKOUT_ATTEMPTS && 
                attempt.FailedAttempts < HARD_LOCK_ATTEMPTS &&
                attempt.FirstLockoutAt.HasValue)
            {
                var lockoutEnd = attempt.FirstLockoutAt.Value.AddSeconds(FIRST_LOCKOUT_DURATION_SECONDS);
                var now = DateTime.UtcNow;

                if (now < lockoutEnd)
                {
                    var secondsRemaining = (int)(lockoutEnd - now).TotalSeconds;
                    _logger.LogWarning("First lockout active for email: {Email}, {Seconds}s remaining", 
                        email, secondsRemaining);
                    return (true, secondsRemaining, false);
                }
                else
                {
                    // First lockout expired, but don't reset attempts
                    // User can try again, but if they fail 5 more times, hard lock
                    _logger.LogInformation("First lockout expired for email: {Email}, attempts: {Attempts}", 
                        email, attempt.FailedAttempts);
                }
            }

            return (false, null, false);
        }

        public async Task RecordFailedAttemptAsync(string email)
        {
            var attempt = await _context.LoginAttempts
                .FirstOrDefaultAsync(a => a.Email.ToLower() == email.ToLower());

            if (attempt == null)
            {
                attempt = new LoginAttempt
                {
                    Email = email.ToLower(),
                    FailedAttempts = 1,
                    LastAttemptAt = DateTime.UtcNow,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };
                _context.LoginAttempts.Add(attempt);
            }
            else
            {
                attempt.FailedAttempts++;
                attempt.LastAttemptAt = DateTime.UtcNow;
                attempt.UpdatedAt = DateTime.UtcNow;

                // Set first lockout timestamp
                if (attempt.FailedAttempts == FIRST_LOCKOUT_ATTEMPTS && !attempt.FirstLockoutAt.HasValue)
                {
                    attempt.FirstLockoutAt = DateTime.UtcNow;
                    _logger.LogWarning("First lockout triggered for email: {Email} (5 failed attempts)", email);
                }

                // Set hard lock
                if (attempt.FailedAttempts >= HARD_LOCK_ATTEMPTS && !attempt.HardLocked)
                {
                    attempt.HardLocked = true;
                    _logger.LogWarning("Hard lock triggered for email: {Email} (10 failed attempts)", email);
                }
            }

            await _context.SaveChangesAsync();

            _logger.LogInformation("Failed attempt recorded for email: {Email}, total attempts: {Attempts}", 
                email, attempt.FailedAttempts);
        }

        public async Task ResetAttemptsAsync(string email)
        {
            var attempt = await _context.LoginAttempts
                .FirstOrDefaultAsync(a => a.Email.ToLower() == email.ToLower());

            if (attempt != null)
            {
                _context.LoginAttempts.Remove(attempt);
                await _context.SaveChangesAsync();
                _logger.LogInformation("Login attempts reset for email: {Email}", email);
            }
        }

        public async Task<string> GenerateUnlockCodeAsync(string email)
        {
            var attempt = await _context.LoginAttempts
                .FirstOrDefaultAsync(a => a.Email.ToLower() == email.ToLower());

            if (attempt == null || !attempt.HardLocked)
            {
                throw new InvalidOperationException("Account is not hard locked");
            }

            // Generate 6-digit code
            var code = GenerateRandomCode();
            
            attempt.UnlockCode = code;
            attempt.UnlockCodeExpiresAt = DateTime.UtcNow.AddMinutes(UNLOCK_CODE_EXPIRY_MINUTES);
            attempt.UnlockCodeAttempts = 0;
            attempt.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            _logger.LogInformation("Unlock code generated for email: {Email}, expires in {Minutes} minutes", 
                email, UNLOCK_CODE_EXPIRY_MINUTES);

            return code;
        }

        public async Task<(bool Success, string Message)> ValidateUnlockCodeAsync(string email, string code)
        {
            var attempt = await _context.LoginAttempts
                .FirstOrDefaultAsync(a => a.Email.ToLower() == email.ToLower());

            if (attempt == null || !attempt.HardLocked)
            {
                return (false, "Account is not locked");
            }

            if (string.IsNullOrEmpty(attempt.UnlockCode))
            {
                return (false, "No unlock code has been generated. Please request a new code.");
            }

            if (!attempt.UnlockCodeExpiresAt.HasValue || DateTime.UtcNow > attempt.UnlockCodeExpiresAt.Value)
            {
                return (false, "Unlock code has expired. Please request a new code.");
            }

            if (attempt.UnlockCodeAttempts >= MAX_UNLOCK_CODE_ATTEMPTS)
            {
                return (false, "Too many incorrect attempts. Please request a new code.");
            }

            // Validate code
            if (attempt.UnlockCode != code)
            {
                attempt.UnlockCodeAttempts++;
                attempt.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();

                var remainingAttempts = MAX_UNLOCK_CODE_ATTEMPTS - attempt.UnlockCodeAttempts;
                _logger.LogWarning("Invalid unlock code for email: {Email}, attempts: {Attempts}/{Max}", 
                    email, attempt.UnlockCodeAttempts, MAX_UNLOCK_CODE_ATTEMPTS);

                if (remainingAttempts > 0)
                {
                    return (false, $"Invalid code. {remainingAttempts} attempt(s) remaining.");
                }
                else
                {
                    return (false, "Too many incorrect attempts. Please request a new code.");
                }
            }

            // Code is correct - unlock account
            _context.LoginAttempts.Remove(attempt);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Account unlocked successfully for email: {Email}", email);

            return (true, "Account unlocked successfully");
        }

        private string GenerateRandomCode()
        {
            // Generate cryptographically secure 6-digit code
            var code = RandomNumberGenerator.GetInt32(100000, 999999).ToString();
            return code;
        }
    }
}
