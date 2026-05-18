using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace IT15_Backend.Models
{
    [Table("Login_Attempts")]
    public class LoginAttempt
    {
        [Key]
        [Column("login_attempt_id")]
        public int LoginAttemptId { get; set; }

        [Required]
        [Column("email")]
        [MaxLength(120)]
        public string Email { get; set; } = string.Empty;

        [Column("failed_attempts")]
        public int FailedAttempts { get; set; } = 0;

        [Column("first_lockout_at")]
        public DateTime? FirstLockoutAt { get; set; }

        [Column("hard_locked")]
        public bool HardLocked { get; set; } = false;

        [Column("unlock_code")]
        [MaxLength(6)]
        public string? UnlockCode { get; set; }

        [Column("unlock_code_expires_at")]
        public DateTime? UnlockCodeExpiresAt { get; set; }

        [Column("unlock_code_attempts")]
        public int UnlockCodeAttempts { get; set; } = 0;

        [Column("last_attempt_at")]
        public DateTime LastAttemptAt { get; set; } = DateTime.UtcNow;

        [Column("created_at")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [Column("updated_at")]
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
