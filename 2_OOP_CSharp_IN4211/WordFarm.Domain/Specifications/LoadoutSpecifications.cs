// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Specification Pattern (Luật Cấm 5 Role)
// Tách biệt hoàn toàn quy tắc kiểm tra nghiệp vụ để dễ bảo trì & viết Unit Test.
// ============================================================================
using WordFarm.Domain.Enums;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.Domain.Specifications;

/// <summary>Giao diện chuẩn của Specification Pattern.</summary>
public interface ISpecification<in T>
{
    (bool IsSatisfied, string ErrorCode, string ErrorMessage) Validate(T candidate);
}

/// <summary>Yêu cầu trang bị 3 ô Nông sản làm Máu của người chơi.</summary>
public sealed record LoadoutRequest(HeroRole Role, IReadOnlyList<string> CropKeys);

/// <summary>
/// Kiểm tra toàn bộ luật cấm nông sản & tải trọng của 5 Role:
/// - Đủ đúng 3 quả hợp lệ.
/// - Xạ Thủ cấm Bí Ngô; Sát Thủ cấm Dưa Hấu & tối đa 2 Bí Ngô;
/// - Hộ Vệ cấm Cà Chua; Pháp Sư cấm Khoai Tây; Nông Dân tự do 100%.
/// </summary>
public sealed class RoleLoadoutSpecification : ISpecification<LoadoutRequest>
{
    public (bool IsSatisfied, string ErrorCode, string ErrorMessage) Validate(LoadoutRequest req)
    {
        if (req.CropKeys == null || req.CropKeys.Count != 3)
            return (false, "LOADOUT_NEED_3_CROPS", "Vui lòng trang bị đúng 3 ô nông sản làm máu trước khi vào hang!");

        int pumpkinCount = 0; // Đếm số Bí Ngô cho luật gánh nặng Sát Thủ
        foreach (var rawKey in req.CropKeys)
        {
            var key = (rawKey ?? "").Trim().ToLowerInvariant();
            if (!GameCatalogs.Crops.ContainsKey(key))
                return (false, "INVALID_CROP_KEY", $"Nông sản '{rawKey}' không tồn tại trong 5 loại cây làm máu.");

            if (key == "pumpkin") pumpkinCount++;

            // Kiểm tra luật cấm riêng của từng Role
            if (req.Role == HeroRole.Ranger && key == "pumpkin")
                return (false, "ROLE_CROP_BANNED", "Xạ Thủ bị CẤM mang Bí Ngô (5 HP) vì quá nặng làm lệch tâm ngắm!");
            if (req.Role == HeroRole.Assassin && key == "watermelon")
                return (false, "ROLE_CROP_BANNED", "Sát Thủ bị CẤM mang Dưa Hấu (4 HP) vì cồng kềnh mất tàng hình!");
            if (req.Role == HeroRole.Paladin && key == "tomato")
                return (false, "ROLE_CROP_BANNED", "Hộ Vệ bị CẤM mang Cà Chua (2 HP) vì vỏ mỏng dễ nát dưới giáp sắt!");
            if (req.Role == HeroRole.Mage && key == "potato")
                return (false, "ROLE_CROP_BANNED", "Pháp Sư bị CẤM mang Khoai Tây (3 HP) vì thổ tính phong ấn Mana!");
            if (req.Role == HeroRole.Trapper && key == "grape")
                return (false, "ROLE_CROP_BANNED", "Thợ Săn Bẫy bị CẤM mang Nho Tím (4 HP)!");
            if (req.Role == HeroRole.Alchemist && key == "beetroot")
                return (false, "ROLE_CROP_BANNED", "Giả Kim Sư bị CẤM mang Củ Dền (5 HP)!");
            if (req.Role == HeroRole.Cleric && key == "carrot")
                return (false, "ROLE_CROP_BANNED", "Mục Sư bị CẤM mang Cà Rốt (1 HP)!");
            if (req.Role == HeroRole.Blacksmith && key == "eggplant")
                return (false, "ROLE_CROP_BANNED", "Thợ Rèn bị CẤM mang Cà Tím (3 HP)!");
            if (req.Role == HeroRole.Bard && key == "broccoli")
                return (false, "ROLE_CROP_BANNED", "Nhạc Công bị CẤM mang Bông Cải Xanh (2 HP)!");
        }

        // Luật gánh nặng Bí Ngô của Sát Thủ: tối đa 2 quả (mỗi quả trừ 3s Thần Tốc)
        if (req.Role == HeroRole.Assassin && pumpkinCount > 2)
            return (false, "HEAVY_LOAD_EXCEEDED", "Sát Thủ chỉ được mang tối đa 2 quả Bí Ngô (Gánh Nặng Bí Ngô)!");

        return (true, string.Empty, string.Empty); // Hợp lệ 100%
    }
}

/// <summary>Kiểm tra giới hạn tối đa 6 vật phẩm mang vào Túi chiến đấu [I].</summary>
public sealed class ActiveBagCapacitySpecification : ISpecification<IReadOnlyList<string>>
{
    public (bool IsSatisfied, string ErrorCode, string ErrorMessage) Validate(IReadOnlyList<string> itemCodes)
    {
        if (itemCodes == null) return (true, string.Empty, string.Empty);
        if (itemCodes.Count > 6)
            return (false, "BAG_MAX_6", "Túi chiến đấu chỉ mang được tối đa 6 vật phẩm!");
        foreach (var code in itemCodes)
            if (!GameCatalogs.CombatItems.ContainsKey(code))
                return (false, "INVALID_ITEM_CODE", $"Vật phẩm '{code}' không có trong 24 món chiến đấu.");
        return (true, string.Empty, string.Empty);
    }
}
