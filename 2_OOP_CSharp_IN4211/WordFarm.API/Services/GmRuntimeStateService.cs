// ============================================================================
// GmRuntimeStateService.cs — Trạng thái Runtime cho GM Toolkit:
// - Bảo trì hẹn giờ (Maintenance Countdown)
// - Hoàn tác (Undo) thao tác sửa Gold/Level/Exp/Stage trong vòng 10 phút
// - Theo dõi Uptime & cảnh báo sức khỏe server
// ============================================================================
using System.Collections.Concurrent;

namespace WordFarm.API.Services;

public sealed record GmUndoSnapshot(
    string UndoId,
    Guid TargetUserId,
    string TargetUsername,
    string AdminUsername,
    int OldGold,
    int OldLevel,
    int OldExp,
    int OldUnlockedStage,
    string Summary,
    DateTime CreatedAtUtc,
    DateTime ExpiresAtUtc
);

public sealed record ScheduledMaintenanceInfo(
    DateTime ScheduledAtUtc,
    string Reason,
    string ScheduledBy,
    DateTime CreatedAtUtc
);

public sealed class GmRuntimeStateService
{
    public DateTime StartedAtUtc { get; } = DateTime.UtcNow;

    private readonly object _maintLock = new();
    private ScheduledMaintenanceInfo? _scheduledMaintenance;

    private readonly ConcurrentDictionary<string, GmUndoSnapshot> _undoMap = new();

    public ScheduledMaintenanceInfo? GetScheduledMaintenance()
    {
        lock (_maintLock)
        {
            if (_scheduledMaintenance != null && _scheduledMaintenance.ScheduledAtUtc < DateTime.UtcNow.AddMinutes(-2))
                _scheduledMaintenance = null;
            return _scheduledMaintenance;
        }
    }

    public ScheduledMaintenanceInfo SetScheduledMaintenance(int delayMinutes, string reason, string adminUsername)
    {
        var clamped = Math.Clamp(delayMinutes, 1, 180);
        var info = new ScheduledMaintenanceInfo(
            DateTime.UtcNow.AddMinutes(clamped),
            string.IsNullOrWhiteSpace(reason) ? "Bảo trì định kỳ hệ thống" : reason.Trim(),
            adminUsername,
            DateTime.UtcNow
        );
        lock (_maintLock) { _scheduledMaintenance = info; }
        return info;
    }

    public void CancelScheduledMaintenance()
    {
        lock (_maintLock) { _scheduledMaintenance = null; }
    }

    public GmUndoSnapshot RecordUndo(
        Guid targetUserId,
        string targetUsername,
        string adminUsername,
        int oldGold,
        int oldLevel,
        int oldExp,
        int oldUnlockedStage,
        string summary)
    {
        PruneExpiredUndos();
        var now = DateTime.UtcNow;
        var entry = new GmUndoSnapshot(
            Guid.NewGuid().ToString("N")[..10].ToUpperInvariant(),
            targetUserId,
            targetUsername,
            adminUsername,
            oldGold,
            oldLevel,
            oldExp,
            oldUnlockedStage,
            summary,
            now,
            now.AddMinutes(10)
        );
        _undoMap[entry.UndoId] = entry;
        return entry;
    }

    public List<GmUndoSnapshot> ListActiveUndos()
    {
        PruneExpiredUndos();
        return _undoMap.Values
            .OrderByDescending(x => x.CreatedAtUtc)
            .Take(20)
            .ToList();
    }

    public bool TryTakeUndo(string undoId, out GmUndoSnapshot? snapshot)
    {
        PruneExpiredUndos();
        if (_undoMap.TryRemove(undoId, out var found) && found.ExpiresAtUtc > DateTime.UtcNow)
        {
            snapshot = found;
            return true;
        }
        snapshot = null;
        return false;
    }

    private void PruneExpiredUndos()
    {
        var now = DateTime.UtcNow;
        foreach (var kv in _undoMap.ToArray())
        {
            if (kv.Value.ExpiresAtUtc <= now)
                _undoMap.TryRemove(kv.Key, out _);
        }
    }
}
