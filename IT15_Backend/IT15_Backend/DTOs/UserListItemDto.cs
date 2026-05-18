namespace IT15_Backend.DTOs;

public class UserListItemDto
{
    public int UserId { get; set; }
    public string FullName { get; set; } = null!;
    public string Email { get; set; } = null!;
    public string? ContactNumber { get; set; }
    public string Role { get; set; } = null!;
    public bool IsActive { get; set; }
    public string? ProfileImageUrl { get; set; }
    public bool GoogleLinked { get; set; }
    public string? GoogleEmail { get; set; }
    public DateTime? GoogleLinkedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}
