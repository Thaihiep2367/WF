// ============================================================================
// villageNpcs.js — Hệ thống NPC tự di chuyển & hội thoại tương tác tại Làng Cổ
// 4 NPC cư dân:
//   1. Thái Hồng Hiệp       (Trưởng Làng & Kiến Trúc Sư)
//   2. Trần Nguyễn Phú Trình (Chủ Quán Cà Phê & Học Giả)
//   3. Lê Bảo Khanh          (Thợ Làm Bánh & Thương Nhân)
//   4. Phạm Nguyễn Tuấn Anh  (Nhạc Công & Nhà Thám Hiểm)
// ============================================================================
import { getSprite } from './worldTilemapRenderer';
import { computeNpcHearts } from '../data/npcTradeCatalog';

const NPC_ASSET_BASE = '/assets/VillageNPCs';

// Map hướng nhìn sang chỉ số hàng trên sprite sheet 96x128 (6 cột x 4 hàng @ 16x32)
// Đã kiểm chứng pixel trực tiếp từ CozyInteriors:
//   row 0 = down, row 1 = up, row 2 = right, row 3 = left
//   col 0..3 = walk (4 frames), col 4..5 = idle (2 frames)
export const NPC_DIR_ROW = {
  down: 0,
  up: 1,
  right: 2,
  left: 3,
};

export const VILLAGE_NPC_DEFS = [
  {
    id: 'hiep',
    name: 'Thái Hồng Hiệp',
    shortName: 'Hồng Hiệp',
    title: 'Chuyên Gia Đồng Nát (Nội Thất)',
    badgeIcon: '🪑',
    accentColor: '#f59e0b',
    sheet: `${NPC_ASSET_BASE}/butler_sheet.png`,
    portrait: `${NPC_ASSET_BASE}/butler_portrait.png`,
    speed: 1.55,
    spawn: { x: 23.7, y: 11.4, dir: 'down' },
    waypoints: [
      { x: 23.7, y: 12.8 },
      { x: 23.7, y: 9.5 },
      { x: 23.7, y: 6.9 },
      { x: 20.5, y: 6.9 },
      { x: 26.8, y: 6.9 },
      { x: 26.2, y: 12.9 },
      { x: 19.8, y: 13.0 },
      { x: 19.8, y: 15.8 },
    ],
    ambientLines: {
      default: [
        'Làng Cổ hôm nay thật yên bình!',
        'Ai ghé thăm quảng trường đấy?',
        'Đường đá cuội lát lại đẹp quá!',
        'Nhớ ghé trang trí nhà nhé!',
      ],
      rain: [
        'Mưa mát quá, cây cối xanh hẳn lên!',
        'Đừng quên mang ô khi dạo làng nhé!',
      ],
      storm: [
        'Bão lớn rồi, mọi người cẩn thận!',
        'Sấm chớp rền vang cả thung lũng!',
      ],
      night: [
        'Đèn đường bật sáng lung linh quá!',
        'Làng về đêm ấm áp thật đấy!',
      ],
    },
    greetings: {
      morning: [
        'Chào buổi sáng, người bạn nông dân! Tôi là Thái Hồng Hiệp, trưởng làng ở đây. Hôm nay ánh nắng trải khắp quảng trường đẹp lắm!',
        'Sáng sớm ra dạo quanh Làng Cổ hít thở không khí trong lành là tuyệt nhất. Nông trại bên kia cầu vẫn ổn chứ?',
      ],
      afternoon: [
        'Chào buổi chiều! Tôi đang đi kiểm tra lại các dãy nhà và đèn đường trong Làng Cổ. Mọi thứ đều ngăn nắp cả!',
        'Rất vui được gặp bạn! Tôi vừa trò chuyện với Phú Trình ở quán cà phê xong, nghe bảo bạn vừa mở rộng nông trại rất hoành tráng.',
      ],
      evening: [
        'Hoàng hôn xuống rồi, ánh đèn từ các mái nhà bắt đầu sáng lên. Làng Cổ lúc chạng vạng là khung cảnh tôi thích nhất!',
      ],
      night: [
        'Chào buổi tối! Dù đã khuya nhưng 9 ngọn đèn đường trong làng luôn thắp sáng cho mọi người đi dạo an toàn.',
      ],
      rain: [
        'Trời đang mưa lất phất! Bạn không bị ướt chứ? Mưa thế này cây trồng bên nông trại chẳng cần tưới mà vẫn tươi tốt!',
      ],
      storm: [
        'Gió bão mạnh quá! Nhưng yên tâm, các ngôi nhà ở Làng Cổ được tôi thiết kế rất kiên cố, cứ ở đây tránh mưa nhé!',
      ],
    },
    chatStories: [
      [
        'Tôi đã dành rất nhiều tâm huyết để quy hoạch Làng Cổ Bên Sông này — từ những cây cầu gỗ bắc qua suối đến từng dãy đèn đường cổ điển.',
        'Nếu bạn muốn trang trí lại bên trong Nhà Chính ở Nông Trại, hãy ghé Tiệm Hoa & Nội Thất nhé! Mua đồ về, xoay bằng phím [R] rồi đặt đâu tùy thích!',
      ],
      [
        'Cả 4 anh em tụi tôi đều sống ở làng này đấy: Phú Trình lo quán cà phê, Bảo Khanh nướng bánh thơm nức ở phía Đông, còn Tuấn Anh thì hay dạo đàn bên bờ sông Tây.',
        'Có thời gian bạn nhớ đi bắt chuyện với cả nhóm nha, mỗi người đều có vài từ vựng hay ho để chia sẻ đấy!',
      ],
      [
        'Bí mật nhỏ nhé: bạn có thể đứng gần các ngôi nhà hoặc cây lớn mà vẫn nhìn rõ nhân vật nhờ lớp làm mờ thông minh. Dạo làng cực kỳ thoáng mắt luôn!',
      ],
    ],
    vocabLessons: [
      { word: 'Architecture', ipa: '/ˈɑːr.kɪ.tek.tʃər/', meaning: 'Kiến trúc, nghệ thuật xây dựng', example: 'The village architecture looks cozy and timeless.' },
      { word: 'Craftsmanship', ipa: '/ˈkræfts.mən.ʃɪp/', meaning: 'Tay nghề tinh xảo, sự khéo léo', example: 'Every wooden bridge shows fine craftsmanship.' },
      { word: 'Sanctuary', ipa: '/ˈsæŋk.tʃu.er.i/', meaning: 'Nơi trú ẩn bình yên, thánh địa', example: 'Our quiet town is a sanctuary after long battles.' },
      { word: 'Blueprint', ipa: '/ˈbluː.prɪnt/', meaning: 'Bản thiết kế, kế hoạch chi tiết', example: 'I drew a blueprint for the new village square.' },
    ],
    tips: [
      'Mẹo kiến trúc: Trong Nhà Chính, cầm nội thất và nhấn [R] để xoay hướng trước khi đặt. Muốn tháo dỡ đồ cũ, chỉ cần cầm Búa Gỡ Đồ rồi bấm vào món đồ đó!',
      'Mẹo di chuyển: Bạn có thể đi thẳng qua Cầu Gỗ phía Đông để về Nông Trại, hoặc dùng bảng Dev Tool [F9] để dịch chuyển nhanh giữa các khu vực!',
    ],
  },

  {
    id: 'trinh',
    name: 'Trần Nguyễn Phú Trình',
    shortName: 'Phú Trình',
    title: 'Trùm Môi Giới Ngôi Sao (Hero)',
    badgeIcon: '⭐',
    accentColor: '#38bdf8',
    sheet: `${NPC_ASSET_BASE}/bartender_sheet.png`,
    portrait: `${NPC_ASSET_BASE}/bartender_portrait.png`,
    speed: 1.48,
    spawn: { x: 17.8, y: 6.9, dir: 'down' },
    waypoints: [
      { x: 17.8, y: 6.9 },
      { x: 14.3, y: 6.9 },
      { x: 14.3, y: 9.8 },
      { x: 14.3, y: 12.6 },
      { x: 21.8, y: 6.9 },
      { x: 24.4, y: 5.2 },
      { x: 24.8, y: 3.4 },
      { x: 19.6, y: 6.9 },
    ],
    ambientLines: {
      default: [
        'Cà phê rang mới thơm quá đi!',
        'Học thêm 1 từ vựng mỗi ngày nhé!',
        'Đọc sách buổi sáng thật sảng khoái!',
        'Ghé Quán Cà Phê làm 1 ly nào!',
      ],
      rain: [
        'Trời mưa mà nhâm nhi cà phê nóng thì hết ý!',
        'Tiếng mưa rơi nghe êm tai thật!',
      ],
      storm: [
        'Bão to quá, vào quán làm tách trà ấm đi!',
        'Sấm chớp làm mình giật cả mình!',
      ],
      night: [
        'Đêm yên tĩnh rất hợp để ôn từ vựng!',
        'Ánh đèn quán cà phê trông thật ấm cúng!',
      ],
    },
    greetings: {
      morning: [
        'Chào buổi sáng! Tôi là Trần Nguyễn Phú Trình. Một tách Espresso nóng sẽ giúp đầu óc minh mẫn để ghép từ vựng nhanh như chớp đấy!',
        'Sáng nay bạn đã thu hoạch nông sản chưa? Lúc nào rảnh nhớ ghé Quán Cà Phê Làng ngồi hàn huyên nhé!',
      ],
      afternoon: [
        'Chào bạn! Buổi chiều hơi buồn ngủ phải không? Tôi vừa pha mẻ cà phê mới, hương thơm bay khắp dãy phố Bắc luôn!',
      ],
      evening: [
        'Hoàng hôn nhuộm vàng cả con đường đá rồi. Tôi đang đi dạo một vòng trước khi quay lại đọc sách từ vựng buổi tối.',
      ],
      night: [
        'Chào buổi tối! Khuya rồi mà bạn vẫn chăm chỉ khám phá Làng Cổ à? Quán cà phê của tôi luôn sáng đèn đón bạn!',
      ],
      rain: [
        'Mưa rơi tí tách thế này mà ngồi dưới mái hiên Quán Cà Phê nghe nhạc thì còn gì bằng! Bạn có muốn học một từ mới không?',
      ],
      storm: [
        'Trời nổi giông bão dữ quá! Đừng đứng lâu ngoài mưa nhé, kẻo cảm lạnh đấy!',
      ],
    },
    chatStories: [
      [
        'Trong Hang Động Quái Vật, mỗi lần bạn ghép đúng từ tiếng Anh là một đòn chí mạng vào quái vật. Từ vựng chính là vũ khí mạnh nhất ở thế giới Word Farm này!',
        'Mình và Hồng Hiệp hay ngồi ở bàn ngoài sân quán cà phê để bàn cách nâng cấp thêm nhiều thử thách thú vị cho mọi người.',
      ],
      [
        'Sáng nào Bảo Khanh cũng mang bánh mì nóng hổi từ tiệm sang đổi lấy cà phê của tôi. Cà phê đắng nhẹ ăn cùng bánh mì bơ tỏi — đúng là bộ đôi hoàn hảo!',
      ],
      [
        'Nếu bạn thấy sâu phá ruộng ở Nông Trại, đừng vội dùng Xẻng nhổ cây nhé! Bấm [F] trả lời đúng 1 câu trắc nghiệm tiếng Anh là bắt sạch sâu và còn nhận thêm từ mới vào Sổ Từ!',
      ],
    ],
    vocabLessons: [
      { word: 'Aroma', ipa: '/əˈroʊ.mə/', meaning: 'Hương thơm dịu nhẹ (cà phê, bánh)', example: 'The rich aroma of roasted coffee fills the street.' },
      { word: 'Eloquent', ipa: '/ˈel.ə.kwənt/', meaning: 'Lưu loát, hùng biện, diễn đạt hay', example: 'Practicing every day makes you an eloquent speaker.' },
      { word: 'Serenity', ipa: '/səˈren.ə.ti/', meaning: 'Sự thanh bình, tĩnh lặng', example: 'Morning rain brings serenity to the riverside village.' },
      { word: 'Wisdom', ipa: '/ˈwɪz.dəm/', meaning: 'Trí tuệ, sự thông thái', example: 'Reading books daily builds lasting wisdom.' },
    ],
    tips: [
      'Mẹo chiến đấu: Trước khi vào Hang Động, hãy mang theo Espresso Shot (+20 giây ghép từ) và các nông sản yêu thích đúng với Hệ Nhân Vật (Role) để tối đa sát thương!',
      'Mẹo học từ: Nhấn phím [B] bất cứ lúc nào để mở Sổ Bách Khoa xem lại toàn bộ từ vựng đã thu thập và thông số quái vật.',
    ],
  },

  {
    id: 'khanh',
    name: 'Lê Bảo Khanh',
    shortName: 'Bảo Khanh',
    title: 'Nhà Nhân Giống Siuuuu Cấp',
    badgeIcon: '🌱',
    accentColor: '#fb923c',
    sheet: `${NPC_ASSET_BASE}/chef_sheet.png`,
    portrait: `${NPC_ASSET_BASE}/chef_portrait.png`,
    speed: 1.65,
    spawn: { x: 29.7, y: 7.2, dir: 'right' },
    waypoints: [
      { x: 31.6, y: 7.1 },
      { x: 29.7, y: 6.9 },
      { x: 29.7, y: 10.2 },
      { x: 29.7, y: 12.9 },
      { x: 29.9, y: 15.6 },
      { x: 30.1, y: 17.5 },
      { x: 26.8, y: 12.9 },
      { x: 27.2, y: 6.9 },
    ],
    ambientLines: {
      default: [
        'Bánh mì mới ra lò nóng hổi đây!',
        'Chào mừng bạn từ Nông Trại sang!',
        'Nông sản tươi bán được giá lắm!',
        'Hôm nay làm mẻ bánh bơ mật ong!',
      ],
      rain: [
        'Mưa thế này ăn bánh nóng mới đã!',
        'Nhanh chân kẻo ướt hết giỏ bánh!',
      ],
      storm: [
        'Ôi gió thổi bay cả mũ đầu bếp mất!',
        'Phải che kỹ quầy hàng ven sông mới được!',
      ],
      night: [
        'Dọn tiệm nghỉ ngơi sau một ngày bận rộn!',
        'Bánh nướng mẻ cuối vẫn còn thơm lừng!',
      ],
    },
    greetings: {
      morning: [
        'A! Chào mừng bạn vừa bước qua Cầu Gỗ sang Làng Cổ! Tôi là Lê Bảo Khanh, chủ Tiệm Bánh Mì ngay góc Đông Bắc đây!',
        'Bánh mì sừng bò vừa ra lò thơm lừng cả khu phố. Bạn trồng nhiều Lúa Mì và Bí Ngô bên nông trại thì nhớ mang sang bán nhé!',
      ],
      afternoon: [
        'Chào người bạn giàu có tương lai! Tôi đang đi kiểm hàng từ Tiệm Bánh Mì xuống Quầy Hàng Ven Sông phía Đông Nam.',
      ],
      evening: [
        'Chiều tà rồi, khách mua bánh hôm nay đông vui lắm! Bạn ghé tiệm có cần mua thêm hạt giống hay nội thất trang trí không?',
      ],
      night: [
        'Chào buổi tối! Lò nướng vừa tắt mà mùi bơ sữa vẫn còn thoang thoảng. Đi dạo ven sông buổi đêm mát mẻ quá phải không?',
      ],
      rain: [
        'Mưa rơi rồi! Thời tiết se lạnh thế này mà có ổ bánh mì giòn rụm thì tuyệt đỉnh luôn!',
      ],
      storm: [
        'Giông bão ầm ầm ngoài kia! Tôi vừa chằng lại bạt ở Quầy Hàng Ven Sông xong, mệt bở hơi tai luôn!',
      ],
    },
    chatStories: [
      [
        'Bí quyết làm giàu nhanh nhất ở vùng này là trồng đúng loại cây yêu thích của Role bạn chọn, rồi đem nông sản chín đến bán ở Chợ hoặc Tiệm Bánh của tôi!',
        'Tuấn Anh lúc nào cũng bảo bánh của tôi ngon nhất thung lũng — chắc tại cậu ấy hay ghé ăn ké mỗi lần đi thám hiểm về!',
      ],
      [
        'Cây cầu gỗ phía Đông nối thẳng Làng Cổ với Nông Trại của bạn đấy. Chỉ cần bước qua cầu là về lại ruộng vườn trong tích tắc!',
      ],
      [
        'Bạn đã thử vào Nhà Kho Thị Trấn ở góc Đông Nam chưa? Rương đồ ở đó liên thông thẳng với Nhà Kho bên Nông Trại nên lấy đồ cực tiện!',
      ],
    ],
    vocabLessons: [
      { word: 'Pastry', ipa: '/ˈpeɪ.stri/', meaning: 'Bánh ngọt nướng (như croissant, tart)', example: 'Fresh pastry from the bakery tastes amazing.' },
      { word: 'Harvest', ipa: '/ˈhɑːr.vɪst/', meaning: 'Vụ mùa, thu hoạch nông sản', example: 'A rich harvest brings plenty of gold coins.' },
      { word: 'Prosperity', ipa: '/prɑːˈsper.ə.ti/', meaning: 'Sự thịnh vượng, sung túc', example: 'Hard work and trade bring prosperity to the town.' },
      { word: 'Ingredient', ipa: '/ɪnˈɡriː.di.ənt/', meaning: 'Nguyên liệu, thành phần nấu ăn', example: 'Sweet corn is my favorite secret ingredient.' },
    ],
    tips: [
      'Mẹo kiếm Vàng: Chọn Role Nông Dân (Farmer) sẽ nhận độc quyền +25% Vàng thưởng! Bán nông sản chín trực tiếp trong tab Nông Sản của Cửa Hàng.',
      'Mẹo quản lý túi: Khi thanh 8 ô đầy, bạn có thể bấm nút chuyển nhanh trong Rương Đồ (Nhà Kho) để cất bớt vật phẩm mà không cần kéo từng cái.',
    ],
  },

  {
    id: 'tuananh',
    name: 'Phạm Nguyễn Tuấn Anh',
    shortName: 'Tuấn Anh',
    title: 'Nhà Ve Chai Chiến Thuật',
    badgeIcon: '⚙️',
    accentColor: '#4ade80',
    sheet: `${NPC_ASSET_BASE}/bard_sheet.png`,
    portrait: `${NPC_ASSET_BASE}/bard_portrait.png`,
    speed: 1.72,
    spawn: { x: 14.3, y: 12.9, dir: 'down' },
    waypoints: [
      { x: 14.3, y: 12.9 },
      { x: 10.4, y: 12.8 },
      { x: 7.1, y: 13.0 },
      { x: 5.8, y: 11.4 },
      { x: 10.6, y: 6.5 },
      { x: 14.3, y: 7.2 },
      { x: 19.8, y: 13.1 },
      { x: 19.8, y: 16.4 },
    ],
    ambientLines: {
      default: [
        'La la la~ Giai điệu Làng Cổ!',
        'Cầu gỗ bên sông ngắm cảnh đã quá!',
        'Thác nước phía Tây Bắc mát rượi!',
        'Sẵn sàng phiêu lưu chinh phục 10 màn!',
      ],
      rain: [
        'Mưa rơi tạo thành bản nhạc tự nhiên!',
        'Bờ sông lúc mưa nhìn thơ mộng ghê!',
      ],
      storm: [
        'Sấm sét như tiếng trống đại nhạc hội!',
        'Đứng xa bờ sông lúc bão nhé bạn!',
      ],
      night: [
        'Đom đóm bay đầy bờ sông đẹp quá!',
        'Gảy một khúc nhạc ru đêm làng cổ~',
      ],
    },
    greetings: {
      morning: [
        'Yo! Chào buổi sáng! Mình là Phạm Nguyễn Tuấn Anh — nhạc công kiêm nhà thám hiểm tự do của Làng Cổ!',
        'Sáng nay gió thổi từ thác nước phía Tây mát lắm! Đi dạo qua hai cây cầu gỗ ngắm sông suối thì tỉnh táo cả ngày!',
      ],
      afternoon: [
        'Chào người anh em! Mình vừa đi một vòng quanh công viên bờ Tây, nghe tiếng thác đổ mà nảy ra bao nhiêu giai điệu mới!',
      ],
      evening: [
        'Chiều xuống rồi, bầu trời đổi sang sắc cam tím cực chill luôn! Bạn có hay sang Đền Cổ Ma Thuật ở phía Nam Nông Trại không?',
      ],
      night: [
        'Đêm xuống là lúc đom đóm kéo ra lấp lánh khắp bờ cỏ! Nhìn khung cảnh Làng Cổ lúc này đẹp như tranh pixel vậy!',
      ],
      rain: [
        'Hê! Mưa rơi thế này lại càng có cảm hứng sáng tác nhạc! Bạn để ý vòng sóng nước mưa bắn trên mặt đất không, sinh động ghê!',
      ],
      storm: [
        'Bão kéo tới rồi! Chớp giật sáng rực cả bầu trời luôn — cảm giác đúng chất phiêu lưu RPG!',
      ],
    },
    chatStories: [
      [
        'Mình thích nhất là băng qua hai cây cầu gỗ phía Tây để ra khu công viên dã ngoại cạnh Hồ Tây và Thác Nước. Chỗ đó có ghế gỗ và bến câu cá cực yên tĩnh!',
        'Hồng Hiệp bảo sắp tới làng còn có thể mở thêm hoạt động câu cá học từ vựng và khám phá Cửa Hang Cổ ở phía Bắc nữa đấy!',
      ],
      [
        'Hồi mới sang làng, mình hay ghé tiệm Bảo Khanh mua bánh mì rồi qua quán Phú Trình ngồi đệm đàn suốt cả buổi chiều. Ở đây ai cũng thân thiện hết!',
      ],
      [
        'Nếu bạn thích đánh Boss trong Hang Động với phong cách chill và dễ thắng hơn, hãy thử mở khóa Role Nhạc Công (Bard) — được cộng thêm +10 giây mỗi lượt và hiện nghĩa tiếng Việt từ Combo x1 luôn!',
      ],
    ],
    vocabLessons: [
      { word: 'Melody', ipa: '/ˈmel.ə.di/', meaning: 'Giai điệu, khúc nhạc êm ái', example: 'He played a cheerful melody by the wooden bridge.' },
      { word: 'Adventure', ipa: '/ədˈven.tʃər/', meaning: 'Cuộc phiêu lưu, chuyến thám hiểm', example: 'Every new path leads to an exciting adventure.' },
      { word: 'Harmony', ipa: '/ˈhɑːr.mə.ni/', meaning: 'Sự hòa hợp, hòa âm', example: 'Nature and music live in perfect harmony here.' },
      { word: 'Horizon', ipa: '/həˈraɪ.zən/', meaning: 'Đường chân trời', example: 'Golden sunlight glows softly along the horizon.' },
    ],
    tips: [
      'Mẹo khám phá: Hãy thử đi bộ qua Cầu Gỗ Tây Bắc và Cầu Gỗ Tây Nam để sang khu công viên ven hồ và ngắm Thác Nước Làng Cổ!',
      'Mẹo chiến đấu: Trong Hang Động, ghép từ nhanh để giữ chuỗi Combo — mỗi Role đều có kỹ năng bị động cực mạnh kích hoạt khi đạt Combo!',
    ],
  },

  // ==========================================================================
  // 4 NPC THƯƠNG NHÂN CHUYÊN BIỆT MỚI (Phương án 2 — Đủ 4 hướng + Chân dung!)
  // ==========================================================================
  {
    id: 'healer',
    name: 'Dược Sư Ngọc Như',
    shortName: 'Ngọc Như',
    title: 'Nhà Nổ Học (Bán Thuốc)',
    badgeIcon: '🧪',
    accentColor: '#ec4899',
    sheet: `${NPC_ASSET_BASE}/healer_sheet.png`,
    portrait: `${NPC_ASSET_BASE}/healer_portrait.png`,
    speed: 1.42,
    spawn: { x: 4.4, y: 5.4, dir: 'down' },
    waypoints: [
      { x: 4.4, y: 5.4 },
      { x: 7.2, y: 6.6 },
      { x: 10.5, y: 6.6 },
      { x: 14.3, y: 6.9 },
      { x: 14.3, y: 10.0 },
      { x: 10.4, y: 12.8 },
      { x: 7.0, y: 13.0 },
      { x: 5.4, y: 11.2 },
    ],
    ambientLines: {
      default: [
        'Hái thêm thảo mộc ven thác nước nào!',
        'Đi Hang nhớ mang Bình Hồi Máu nhé!',
        'Cún Y Tá Milo hôm nay ngoan quá!',
        'Thu mua Quả Mọng & Củ Dền giá cao!',
      ],
      rain: [
        'Nước mưa giúp dược thảo mọc xanh tốt!',
        'Cẩn thận kẻo cảm lạnh dưới mưa nhé!',
      ],
      storm: [
        'Bão to rồi, giữ ấm cơ thể nha bạn!',
        'Mình pha sẵn thuốc giải cảm đây rồi!',
      ],
      night: [
        'Đêm xuống sương lạnh, nhớ uống trà ấm!',
        'Đang sắc mẻ thuốc Hồi Sinh Thiên Thần...',
      ],
    },
    greetings: {
      morning: [
        'Chào buổi sáng an lành! Mình là Dược Sư Ngọc Như. Bạn cần Bình Hồi Máu, Thuốc Giải Độc hay muốn bán thảo mộc tươi không?',
      ],
      afternoon: [
        'Chào bạn! Mình vừa đi dạo từ Nhà Ven Thác Nước sang hái thảo dược. Mình thu mua Quả Mọng, Bông Cải và Củ Dền giá cao hơn Chợ Quê đó!',
      ],
      evening: [
        'Chiều muộn rồi, bạn có mệt sau chuyến đi Hang không? Ghé quầy dược mình chuẩn bị sẵn Bình Máu & Thuốc Giải Độc nhé!',
      ],
      night: [
        'Khuya rồi vẫn đi dạo sao? Nếu sắp vào Hang đánh Boss, đừng quên mang theo Angel Wings Elixir phòng thân nhé!',
      ],
      rain: [
        'Trời mưa mát dịu thế này thảo dược thơm lắm! Bạn ghé trú mưa rồi xem thử quầy thuốc của mình đi!',
      ],
      storm: [
        'Bão mạnh quá! Mình vừa thu gọn hết lá thuốc vào giỏ, may mà kịp lúc!',
      ],
    },
    chatStories: [
      [
        'Mình mở dược phòng nhỏ gần Thác Nước phía Tây vì nguồn nước suối ở đây cực kỳ trong lành, pha chế Bình Hồi Máu và Thuốc Giải Độc rất hiệu nghiệm.',
        'Nếu bạn hay bị quái gây Độc hay Thiêu Đốt trong Hang Động, hãy mở khóa Role Mục Sư (Cleric) hoặc mang theo Green Antidote nhé!',
      ],
      [
        'Cún Vàng Milo và Cún Nâu Rex rất hay chạy qua dược phòng chơi. Bạn có thể nhận nuôi hai bé ngay tại quầy của mình luôn!',
      ],
    ],
    vocabLessons: [
      { word: 'Remedy', ipa: '/ˈrem.ə.di/', meaning: 'Phương thuốc chữa trị', example: 'Fresh berries make a wonderful natural remedy.' },
      { word: 'Antidote', ipa: '/ˈæn.ti.doʊt/', meaning: 'Thuốc giải độc', example: 'Carry a green antidote before entering deep caves.' },
      { word: 'Vitality', ipa: '/vaɪˈtæl.ə.ti/', meaning: 'Sức sống, sinh lực', example: 'A warm health jar restores your vitality quickly.' },
      { word: 'Elixir', ipa: '/ɪˈlɪk.sər/', meaning: 'Tiên dược, thuốc hồi sinh', example: 'The angel wings elixir revives every fallen crop.' },
    ],
    tips: [
      'Mẹo dược sư: Quả Mọng, Bông Cải Xanh và Củ Dền bán cho mình được thưởng +25% Vàng, gặp ngày Đang Cần lên tới +40% lận đó!',
      'Mẹo đi Hang: Role Mục Sư (Cleric) tự giải Độc/Cháy/Băng/Mù miễn phí — cực khỏe khi đánh màn có Slime Độc hoặc Dơi Lửa!',
    ],
  },

  {
    id: 'librarian',
    name: 'Thủ Thư Ngọc Chung',
    shortName: 'Ngọc Chung',
    title: 'Thủ Thư & Giám Định Cổ Vật',
    badgeIcon: '📚',
    accentColor: '#a855f7',
    sheet: `${NPC_ASSET_BASE}/librarian_sheet.png`,
    portrait: `${NPC_ASSET_BASE}/librarian_portrait.png`,
    speed: 1.38,
    spawn: { x: 25.0, y: 4.2, dir: 'down' },
    waypoints: [
      { x: 25.0, y: 3.2 },
      { x: 24.6, y: 5.4 },
      { x: 23.7, y: 6.9 },
      { x: 20.5, y: 6.9 },
      { x: 17.5, y: 6.9 },
      { x: 26.8, y: 6.9 },
      { x: 23.7, y: 9.8 },
      { x: 23.7, y: 12.8 },
    ],
    ambientLines: {
      default: [
        'Thu mua Cổ Vật trùng giá cao nhất làng!',
        'Cuộn Gợi Ý & Mực Thần sẵn sàng!',
        'Cửa Hang Cổ phía Bắc ẩn chứa nhiều cổ thư...',
        'Mèo Trắng Bông giúp cộng +8s ghép từ!',
      ],
      rain: [
        'Phải che kỹ mấy cuộn cổ thư kẻo ướt!',
        'Trời mưa ngồi đọc sách thật yên bình...',
      ],
      storm: [
        'Sấm sét nổ gần Cửa Hang Cổ quá!',
        'Bảo quản cổ vật thật cẩn thận nào!',
      ],
      night: [
        'Ban đêm là lúc tinh thể ma thuật sáng nhất!',
        'Đang giải mã văn tự trên Bia Cổ Ngữ...',
      ],
    },
    greetings: {
      morning: [
        'Chào nhà sưu tầm tri thức! Tôi là Thủ Thư Ngọc Chung. Bạn có Cổ Vật trùng lặp muốn giám định bán giá cao không?',
      ],
      afternoon: [
        'Hân hạnh gặp bạn! Tôi vừa khảo sát gần Cửa Hang Cổ phía Bắc. Nếu cần Cuộn Gợi Ý, Đồng Hồ Hư Không hay Mực Giải Từ 100%, cứ ghé tôi nhé!',
      ],
      evening: [
        'Ánh hoàng hôn chiếu lên những viên Pha Lê thật huyền ảo. Bạn đã sưu tập đủ bộ 20 Cổ Vật trong Sách Bách Khoa chưa?',
      ],
      night: [
        'Đêm tĩnh mịch rất thích hợp để nghiên cứu cổ ngữ. Đừng quên tôi luôn giữ lại 1 bản gốc cho bạn khi thu mua Cổ Vật dư!',
      ],
      rain: [
        'Mưa lất phất bên hiên thư viện — bạn muốn xem vài cuộn phép hay bán bớt cổ vật trùng không?',
      ],
      storm: [
        'Cơn bão này mang theo linh khí kỳ lạ từ Đền Cổ Ma Thuật đấy!',
      ],
    },
    chatStories: [
      [
        'Mỗi khi bạn quay Gacha ở Đền Ma Thuật hoặc thắng màn Hang Động, nếu nhặt trúng Cổ Vật đã có rồi thì đừng lo — mang sang đây tôi giám định thu mua cao hơn tới +35%!',
        'Và yên tâm tuyệt đối: tôi chỉ thu mua phần dư, luôn giữ lại ít nhất 1 bản để bạn không bao giờ mất Buff 5/5 Bộ Sưu Tập!',
      ],
      [
        'Ngoài cổ thư, tôi còn bán Kệ Sách Cao, Bàn Học Gỗ Sồi và Vạc Ma Thuật Sôi để bạn dựng góc thư viện ma pháp ngay trong Nhà Chính đấy!',
      ],
    ],
    vocabLessons: [
      { word: 'Artifact', ipa: '/ˈɑːr.tə.fækt/', meaning: 'Cổ vật, tạo tác khảo cổ', example: 'The librarian appraised the ancient crystal artifact.' },
      { word: 'Manuscript', ipa: '/ˈmæn.jə.skrɪpt/', meaning: 'Bản thảo viết tay cổ', example: 'This manuscript reveals hidden dungeon secrets.' },
      { word: 'Wisdom', ipa: '/ˈwɪz.dəm/', meaning: 'Trí tuệ, sự thông thái', example: 'Every new English word adds to your wisdom.' },
      { word: 'Archive', ipa: '/ˈɑːr.kaɪv/', meaning: 'Kho lưu trữ tài liệu cổ', example: 'Our village archive preserves tales of the Stone Dragon.' },
    ],
    tips: [
      'Mẹo giám định: Tôi là người duy nhất ở Làng Cổ thu mua TOÀN BỘ 20 loại Cổ Vật trùng lặp, riêng Tinh Thể & Cổ Thư thưởng tới +35% Vàng!',
      'Mẹo ghép từ khó: Mang theo Ancient Hint Scroll hoặc Master Quill & Ink (bán ở Nhà Ve Chai Chiến Thuật Tuấn Anh) sẽ giúp bạn vượt qua từ dài dễ dàng!',
    ],
  },

  {
    id: 'maid',
    name: 'Quản Gia Khiêm',
    shortName: 'Khiêm',
    title: 'Chủ Trại Thú Cưng Đồng Hành',
    badgeIcon: '🐾',
    accentColor: '#14b8a6',
    sheet: `${NPC_ASSET_BASE}/maid_sheet.png`,
    portrait: `${NPC_ASSET_BASE}/maid_portrait.png`,
    speed: 1.56,
    spawn: { x: 29.8, y: 13.0, dir: 'down' },
    waypoints: [
      { x: 29.8, y: 13.0 },
      { x: 29.8, y: 15.6 },
      { x: 30.0, y: 17.6 },
      { x: 32.8, y: 17.6 },
      { x: 24.4, y: 18.2 },
      { x: 26.8, y: 12.9 },
      { x: 29.7, y: 10.2 },
      { x: 30.8, y: 11.1 },
    ],
    ambientLines: {
      default: [
        '8 bé Mèo & Cún đang chờ nhận nuôi nè!',
        'Đèn ấm & Chậu cây xinh cho Nhà Chính!',
        'Thu mua Cà Rốt & Ngô làm bữa cho Pet!',
        'Cho Pet ăn trước khi vào Hang rất mạnh!',
      ],
      rain: [
        'Mấy bé Mèo thích nằm nghe mưa lắm!',
        'Phải lau khô chân cho các bé Cún thôi!',
      ],
      storm: [
        'Bão lớn rồi, ôm mấy bé thú cưng cho đỡ sợ!',
        'Cây cảnh ngoài sân may đã buộc kỹ!',
      ],
      night: [
        'Thắp Chân Nến Vàng lên cho ấm phòng nào!',
        'Chúc các bé thú cưng ngủ ngon nhé~',
      ],
    },
    greetings: {
      morning: [
        'Chào buổi sáng vui vẻ! Mình là Quản Gia Khiêm, chuyên chăm sóc 8 bé Thú Cưng Đồng Hành và bán Cây Cảnh, Đèn Sưởi cho Nhà Chính nè!',
      ],
      afternoon: [
        'A, bạn ghé chơi rồi! Bạn muốn nhận nuôi thêm Mèo hay Cún vào Hang chiến đấu cùng không? Cả 8 bé đều có mặt ở tiệm mình đấy!',
      ],
      evening: [
        'Chiều xuống rồi, đặt thêm Đèn Đứng hoặc Chân Nến Vàng trong Nhà Chính sẽ phát ánh sáng ấm áp lung linh cực đẹp luôn!',
      ],
      night: [
        'Chào buổi tối! Mình vừa đi kiểm tra Quầy Hàng Ven Sông xong. Nếu có dư Hạt Giống hay Gấu Bông lưu niệm, mang bán cho mình nhé!',
      ],
      rain: [
        'Mưa lất phất bên sông Đông dễ thương quá! Mấy bé Mèo nhà mình cứ đòi ăn Cà Rốt và Ngô suốt thôi!',
      ],
      storm: [
        'Sấm to quá làm bé Mèo Trắng giật mình! Bạn vào xem thú cưng và đồ trang trí một chút cho ấm nhé!',
      ],
    },
    chatStories: [
      [
        'Mỗi bé Thú Cưng đều có kỹ năng riêng cực xịn trong Hang Động: Mèo Xám Luna tăng +35% Vàng, Cún Tuyết Shiro đóng băng toàn sân, còn Hắc Khuyển Shadow quét sát thương AoE!',
        'Trước khi vào Hang, nhớ bấm nút "Cho Pet Ăn" trong bảng Chuẩn Bị Trận để bé kích hoạt ✨ HƯNG PHẤN (-1 lượt hồi chiêu) nhé!',
      ],
      [
        'Mình cũng thu mua Hạt Giống dư thừa (hoàn 55%), nông sản tươi cho mấy bé ăn (+22%), và các món Kỷ Vật dễ thương như Gấu Bông hay Quả Cầu Tuyết (+30%)!',
      ],
    ],
    vocabLessons: [
      { word: 'Companion', ipa: '/kəmˈpæn.jən/', meaning: 'Người bạn đồng hành', example: 'A loyal pet is your best companion in the cave.' },
      { word: 'Lantern', ipa: '/ˈlæn.tərn/', meaning: 'Đèn lồng, đèn chiếu sáng', example: 'A golden lantern brightens every corner at night.' },
      { word: 'Botanical', ipa: '/bəˈtæn.ɪ.kəl/', meaning: 'Thuộc về thực vật, cây cảnh', example: 'Green ferns add botanical charm to your home.' },
      { word: 'Affection', ipa: '/əˈfek.ʃən/', meaning: 'Tình cảm yêu thương, gắn bó', example: 'Feeding treats builds deep affection with your pet.' },
    ],
    tips: [
      'Mẹo thú cưng: Tại quầy của mình có ĐẦY ĐỦ cả 8 bé Mèo & Cún — tăng Tim thân thiết lên 5♥ sẽ được giảm ngay 12% giá nhận nuôi đó!',
      'Mẹo ánh sáng: Đèn Đầu Giường, Đèn Đứng và Chân Nến Vàng đều phát quầng sáng ấm thật trong Nhà Chính vào ban đêm!',
    ],
  },
];

// Preload toàn bộ sprite sheet & portrait 32x32 ngay khi khởi động
for (const def of VILLAGE_NPC_DEFS) {
  getSprite(def.sheet);
  getSprite(def.portrait);
}

// ============================================================================
// TRẠNG THÁI RUNTIME CỦA 4 NPC (được cập nhật 60fps trong vòng lặp Canvas)
// ============================================================================
const npcStates = VILLAGE_NPC_DEFS.map((def, idx) => ({
  id: def.id,
  def,
  x: def.spawn.x,
  y: def.spawn.y,
  dir: def.spawn.dir || 'down',
  moving: false,
  state: 'idle', // 'idle' | 'walk' | 'talking'
  stateTimer: 1.0 + idx * 0.7, // Mỗi NPC bắt đầu bước đi lệch nhịp tự nhiên
  waypointIdx: idx % def.waypoints.length,
  targetX: def.spawn.x,
  targetY: def.spawn.y,
  stuckTimer: 0,
  walkPhase: idx * 1.4,
  // Bong bóng thoại nhỏ thoáng qua khi đang đi dạo
  bubbleText: '',
  bubbleTimer: 0,
  nextBubbleCooldown: 4.5 + idx * 2.8,
  // Emote ngắn khi vừa nói chuyện xong (♥, ♪, !)
  emote: '',
  emoteTimer: 0,
  // Bộ đếm đã nói chuyện & cấp độ thân thiết (lưu nhẹ trong bộ nhớ phiên)
  talkCount: 0,
  storyIdx: 0,
  vocabIdx: 0,
  tipIdx: 0,
}));

export function getVillageNpcs() {
  return npcStates;
}

export function getVillageNpcById(id) {
  return npcStates.find(n => n.id === id) || null;
}

/** Đồng bộ số lần trò chuyện & cấp Tim từ snapshot.npcRelations (Cloud Save) xuống state runtime */
export function syncNpcRelationsFromSnapshot(npcRelations) {
  if (!npcRelations || typeof npcRelations !== 'object') return;
  for (const npc of npcStates) {
    const rel = npcRelations[npc.id];
    if (rel && typeof rel.talkCount === 'number') {
      npc.talkCount = Math.max(npc.talkCount, rel.talkCount);
    }
  }
}

/** Chọn 1 điểm đến kế tiếp cho NPC (ưu tiên các waypoint trong lộ trình + lượn nhẹ xung quanh) */
function pickNextTarget(npc, isBlockedFn) {
  const wps = npc.def.waypoints;
  if (!wps || wps.length === 0) return;

  // Chọn 1 waypoint khác vị trí hiện tại (ưu tiên ngẫu nhiên để đường đi tự nhiên)
  for (let tries = 0; tries < 6; tries++) {
    const nextIdx = (npc.waypointIdx + 1 + Math.floor(Math.random() * Math.max(1, wps.length - 1))) % wps.length;
    const wp = wps[nextIdx];
    const jitterX = (Math.random() - 0.5) * 0.8;
    const jitterY = (Math.random() - 0.5) * 0.6;
    const tx = wp.x + jitterX;
    const ty = wp.y + jitterY;
    if (!isBlockedFn(tx, ty) && Math.hypot(tx - npc.x, ty - npc.y) > 1.2) {
      npc.waypointIdx = nextIdx;
      npc.targetX = tx;
      npc.targetY = ty;
      return;
    }
    if (!isBlockedFn(wp.x, wp.y)) {
      npc.waypointIdx = nextIdx;
      npc.targetX = wp.x;
      npc.targetY = wp.y;
      return;
    }
  }
  // Fallback về điểm spawn
  npc.targetX = npc.def.spawn.x;
  npc.targetY = npc.def.spawn.y;
}

function directionFromDelta(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

function pickAmbientLine(def, worldEnv) {
  const w = worldEnv?.weather || 'sunny';
  const mins = worldEnv?.minutes ?? 720;
  const isNight = mins >= 1140 || mins < 330;
  let pool = def.ambientLines.default;
  if (w === 'storm' && def.ambientLines.storm?.length) pool = def.ambientLines.storm;
  else if (w === 'rain' && def.ambientLines.rain?.length) pool = def.ambientLines.rain;
  else if (isNight && def.ambientLines.night?.length && Math.random() < 0.65) pool = def.ambientLines.night;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Cập nhật AI di chuyển tự động cho toàn bộ NPC trong Làng Cổ (60fps)
 * @param {number} dt - delta time (giây)
 * @param {object} player - { x, y }
 * @param {string|null} talkingNpcId - id NPC đang mở hội thoại với người chơi
 * @param {object|null} worldEnv - trạng thái thời tiết & giờ trong ngày
 * @param {function} isBlockedFn - hàm kiểm tra va chạm địa hình/nhà/cây (isVillageBlocked)
 */
export function updateVillageNpcs(dt, player, talkingNpcId, worldEnv, isBlockedFn) {
  const safeDt = Math.min(0.05, Math.max(0, dt));

  for (const npc of npcStates) {
    // Giảm bộ đếm emote & bong bóng thoại ngắn
    if (npc.emoteTimer > 0) {
      npc.emoteTimer = Math.max(0, npc.emoteTimer - safeDt);
      if (npc.emoteTimer === 0) npc.emote = '';
    }
    if (npc.bubbleTimer > 0) {
      npc.bubbleTimer = Math.max(0, npc.bubbleTimer - safeDt);
      if (npc.bubbleTimer === 0) npc.bubbleText = '';
    }

    // 1. Nếu đang nói chuyện với người chơi -> dừng bước và quay mặt về phía người chơi!
    if (talkingNpcId && npc.id === talkingNpcId) {
      npc.state = 'talking';
      npc.moving = false;
      npc.bubbleText = '';
      npc.bubbleTimer = 0;
      if (player) {
        npc.dir = directionFromDelta(player.x - npc.x, player.y - npc.y);
      }
      continue;
    } else if (npc.state === 'talking') {
      // Vừa kết thúc hội thoại -> nghỉ nhẹ 1.2s rồi tiếp tục đi dạo
      npc.state = 'idle';
      npc.stateTimer = 1.2;
      npc.emote = '♥';
      npc.emoteTimer = 1.8;
    }

    // Bong bóng thoại tự nhiên khi đang đi dạo quanh làng
    npc.nextBubbleCooldown -= safeDt;
    if (npc.nextBubbleCooldown <= 0) {
      npc.nextBubbleCooldown = 9 + Math.random() * 9;
      // Chỉ bật bong bóng khi không quá xa người chơi để cảm giác sống động
      const distP = player ? Math.hypot(player.x - npc.x, player.y - npc.y) : 0;
      if (distP < 15) {
        npc.bubbleText = pickAmbientLine(npc.def, worldEnv);
        npc.bubbleTimer = 3.8;
      }
    }

    // 2. Trạng thái đứng nghỉ (idle) -> chờ hết giờ rồi chọn điểm đến mới
    if (npc.state === 'idle') {
      npc.moving = false;
      npc.stateTimer -= safeDt;
      // Nếu người chơi đứng rất gần (< 2.3 ô) khi NPC đang nghỉ -> quay mặt nhìn chào thân thiện!
      if (player && Math.hypot(player.x - npc.x, player.y - npc.y) < 2.3) {
        npc.dir = directionFromDelta(player.x - npc.x, player.y - npc.y);
      }
      if (npc.stateTimer <= 0) {
        pickNextTarget(npc, isBlockedFn);
        npc.state = 'walk';
        npc.stuckTimer = 0;
        npc.stateTimer = 8 + Math.random() * 6; // Thời gian tối đa 1 chặng đi
      }
      continue;
    }

    // 3. Trạng thái đi bộ (walk) hướng về (targetX, targetY)
    const dx = npc.targetX - npc.x;
    const dy = npc.targetY - npc.y;
    const dist = Math.hypot(dx, dy);
    npc.stateTimer -= safeDt;

    if (dist < 0.25 || npc.stateTimer <= 0) {
      npc.state = 'idle';
      npc.moving = false;
      npc.stateTimer = 2.0 + Math.random() * 3.6;
      continue;
    }

    // Tránh đâm thẳng vào người chơi khi đang đi ngang qua
    if (player) {
      const pdx = player.x - npc.x;
      const pdy = player.y - npc.y;
      const pDist = Math.hypot(pdx, pdy);
      if (pDist < 0.95) {
        // Dừng nhẹ nhường đường và nhìn người chơi
        npc.moving = false;
        npc.dir = directionFromDelta(pdx, pdy);
        npc.stuckTimer += safeDt;
        if (npc.stuckTimer > 1.6) {
          npc.state = 'idle';
          npc.stateTimer = 1.4;
          npc.stuckTimer = 0;
        }
        continue;
      }
    }

    // Tách nhẹ nếu 2 NPC đi sát nhau
    let sepX = 0;
    let sepY = 0;
    for (const other of npcStates) {
      if (other.id === npc.id) continue;
      const odx = npc.x - other.x;
      const ody = npc.y - other.y;
      const oDist = Math.hypot(odx, ody);
      if (oDist > 0.01 && oDist < 1.05) {
        const push = (1.05 - oDist) * 0.65;
        sepX += (odx / oDist) * push;
        sepY += (ody / oDist) * push;
      }
    }

    const vx = dx / dist + sepX;
    const vy = dy / dist + sepY;
    const vLen = Math.hypot(vx, vy) || 1;
    const step = npc.def.speed * safeDt;
    const stepX = (vx / vLen) * step;
    const stepY = (vy / vLen) * step;

    const nx = npc.x + stepX;
    const ny = npc.y + stepY;
    let moved = false;

    if (!isBlockedFn(nx, ny)) {
      npc.x = nx;
      npc.y = ny;
      moved = true;
    } else if (!isBlockedFn(nx, npc.y)) {
      npc.x = nx;
      moved = true;
    } else if (!isBlockedFn(npc.x, ny)) {
      npc.y = ny;
      moved = true;
    }

    if (moved) {
      npc.moving = true;
      npc.walkPhase += safeDt * 6.5;
      npc.dir = directionFromDelta(stepX, stepY);
      npc.stuckTimer = 0;
    } else {
      npc.moving = false;
      npc.stuckTimer += safeDt;
      if (npc.stuckTimer > 0.45) {
        // Gặp vật cản -> nghỉ ngắn rồi đổi hướng sang waypoint khác
        npc.state = 'idle';
        npc.stateTimer = 0.8 + Math.random() * 1.2;
        npc.stuckTimer = 0;
      }
    }
  }
}

/** Tìm NPC gần người chơi nhất trong tầm nói chuyện (mặc định <= 2.15 ô) */
export function findNearVillageNpc(player, maxDist = 2.15) {
  let best = null;
  let bestD = maxDist;
  for (const npc of npcStates) {
    const d = Math.hypot(player.x - npc.x, player.y - npc.y);
    if (d <= bestD) {
      best = npc;
      bestD = d;
    }
  }
  return best;
}

/** Tìm NPC trúng click chuột trên bản đồ Làng Cổ (tọa độ world tile wx, wy) */
export function findVillageNpcAtWorld(wx, wy) {
  let best = null;
  let bestD = 1.15;
  for (const npc of npcStates) {
    // Tâm thân nhân vật cao hơn chân khoảng 0.55 ô
    const d = Math.hypot(wx - npc.x, wy - (npc.y - 0.52));
    if (d <= bestD) {
      best = npc;
      bestD = d;
    }
  }
  return best;
}

/** Tạo lời chào mở đầu linh hoạt theo thời tiết & khung giờ hiện tại */
export function buildNpcGreeting(npcId, worldEnv, npcRelations = null) {
  const npc = getVillageNpcById(npcId);
  if (!npc) return null;
  npc.talkCount += 1;

  const w = worldEnv?.weather || 'sunny';
  const mins = worldEnv?.minutes ?? 720;
  let key = 'afternoon';
  if (w === 'storm') key = 'storm';
  else if (w === 'rain') key = 'rain';
  else if (mins >= 330 && mins < 690) key = 'morning';
  else if (mins >= 690 && mins < 1020) key = 'afternoon';
  else if (mins >= 1020 && mins < 1140) key = 'evening';
  else key = 'night';

  const pool = npc.def.greetings[key] || npc.def.greetings.morning;
  const line = pool[(npc.talkCount - 1) % pool.length];
  const savedRel = npcRelations?.[npcId];
  const hearts = savedRel
    ? computeNpcHearts({ talkCount: Math.max(npc.talkCount, savedRel.talkCount || 0), tradeCount: savedRel.tradeCount || 0 })
    : computeNpcHearts({ talkCount: npc.talkCount, tradeCount: 0 });
  return {
    npc,
    lines: [line],
    hearts,
  };
}

/** Lấy đoạn tâm sự tiếp theo của NPC (xoay vòng tự nhiên, không lặp ngay) */
export function nextNpcStory(npcId) {
  const npc = getVillageNpcById(npcId);
  if (!npc) return ['Rất vui được trò chuyện với bạn!'];
  const stories = npc.def.chatStories;
  const picked = stories[npc.storyIdx % stories.length];
  npc.storyIdx = (npc.storyIdx + 1) % stories.length;
  npc.talkCount += 1;
  return picked;
}

/** Lấy 1 bài học từ vựng tiếng Anh ngắn từ NPC */
export function nextNpcVocab(npcId) {
  const npc = getVillageNpcById(npcId);
  if (!npc) return null;
  const list = npc.def.vocabLessons;
  const vocab = list[npc.vocabIdx % list.length];
  npc.vocabIdx = (npc.vocabIdx + 1) % list.length;
  npc.talkCount += 1;
  return vocab;
}

/** Lấy 1 mẹo chơi hữu ích từ NPC */
export function nextNpcTip(npcId) {
  const npc = getVillageNpcById(npcId);
  if (!npc) return 'Hãy khám phá khắp Làng Cổ và Nông Trại nhé!';
  const list = npc.def.tips;
  const tip = list[npc.tipIdx % list.length];
  npc.tipIdx = (npc.tipIdx + 1) % list.length;
  return tip;
}
