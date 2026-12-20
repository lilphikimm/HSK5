import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA_PATH = path.join(ROOT, 'data', 'hsk5-vi.js');

export const TOPICS = [
  'Giao tiếp & Ứng xử',
  'Cảm xúc & Tính cách',
  'Công việc & Kinh doanh',
  'Kinh tế & Tài chính',
  'Giáo dục & Học tập',
  'Sức khỏe & Y tế',
  'Đời sống & Gia đình',
  'Ẩm thực & Mua sắm',
  'Du lịch & Giao thông',
  'Xã hội & Pháp luật',
  'Văn hóa & Nghệ thuật',
  'Công nghệ & Truyền thông',
  'Thiên nhiên & Môi trường',
  'Thời gian & Không gian',
  'Động từ hành động chung',
  'Phó từ & Liên từ HSK 5',
];

const RULES = [
  {
    topic: 'Sức khỏe & Y tế',
    re: /\b(bác sĩ|y tá|bệnh|thuốc|tiêm|phẫu thuật|điều trị|chữa|khám|triệu chứng|sức khỏe|dạ dày|tim|máu|da|xương|cơ thể|ngất|sốt|ho|đau|nhức|ngứa|dị ứng|viêm|ung thư|vết thương|mát-xa|xoa bóp|tập thể dục|chóng mặt|nôn|thở|hô hấp|thị lực|cận thị|dinh dưỡng|vitamin|doctor|hospital|medicine|disease|illness|symptom|treatment|surgery|injection|fever|headache|stomach|heart|blood|muscle|bone|wound|health|cough|sneeze|breathe|allergy|massage)\b/i,
  },
  {
    topic: 'Ẩm thực & Mua sắm',
    re: /\b(ăn|uống|nấu|nướng|chiên|xào|hấp|luộc|canh|súp|cơm|mì|bánh|thịt|cá|rau|trái cây|hoa quả|táo|chuối|nho|lê|đào|dưa|trứng|sữa|trà|cà phê|rượu|bia|nước ép|gia vị|muối|đường|tiêu|ớt|giấm|xì dầu|nhà hàng|quán|thực đơn|hóa đơn|mua|bán|giá|rẻ|đắt|giảm giá|mặc cả|siêu thị|chợ|cửa hàng|quần áo|giày|mũ|túi|váy|màu|cỡ|food|cook|bake|fry|boil|soup|rice|noodle|bread|meat|fruit|vegetable|milk|tea|coffee|wine|beer|sugar|salt|spicy|sour|sweet|bitter|restaurant|menu|shop|buy|sell|price|discount|cheap|expensive|supermarket|market|snack)\b/i,
  },
  {
    topic: 'Du lịch & Giao thông',
    re: /\b(xe|ô tô|tàu|máy bay|thuyền|ga|sân bay|bến|đường|phố|ngã tư|đèn giao thông|tắc đường|lái xe|vé|hộ chiếu|visa|hành lý|vali|khách sạn|nhà nghỉ|du lịch|phong cảnh|tham quan|bản đồ|hướng dẫn viên|khởi hành|hạ cánh|cất cánh|quá cảnh|chuyến bay|tốc độ|tai nạn|bằng lái|xăng|đỗ xe|car|bus|train|plane|airport|station|ticket|passport|luggage|hotel|travel|tour|scenery|map|drive|traffic|flight|depart|arrive|highway|subway|bicycle)\b/i,
  },
  {
    topic: 'Công nghệ & Truyền thông',
    re: /\b(máy tính|điện thoại|mạng|internet|phần mềm|phần cứng|ứng dụng|trang web|email|tải|lưu|xóa|in|bàn phím|chuột|màn hình|pin|sạc|tín hiệu|dữ liệu|hệ thống|công nghệ|kỹ thuật|robot|tự động|điện tử|máy ảnh|quay phim|báo chí|tin tức|phát sóng|truyền hình|quảng cáo|phỏng vấn|xuất bản|tạp chí|biên tập|computer|software|hardware|internet|network|website|data|digital|technology|technical|phone|camera|battery|screen|print|news|media|broadcast|journalist|publish|advertise|interview|editor)\b/i,
  },
  {
    topic: 'Kinh tế & Tài chính',
    re: /\b(tiền|tài chính|ngân hàng|tài khoản|thẻ|rút tiền|gửi tiền|chuyển khoản|vay|nợ|lãi suất|tỷ giá|vốn|đầu tư|lợi nhuận|lỗ|thuế|bảo hiểm|cổ phiếu|thị trường|kinh tế|thương mại|xuất khẩu|nhập khẩu|lạm phát|ngân sách|chi phí|thu nhập|lương|thưởng|hóa đơn|biên lai|giá trị|tài sản|money|bank|account|loan|debt|interest rate|exchange rate|capital|invest|profit|loss|tax|insurance|stock|economy|economic|trade|export|import|budget|income|salary|expense|currency|cash|rich|wealth)\b/i,
  },
  {
    topic: 'Công việc & Kinh doanh',
    re: /\b(công ty|doanh nghiệp|công việc|nghề nghiệp|nhân viên|sếp|giám đốc|chủ tịch|lãnh đạo|quản lý|đồng nghiệp|khách hàng|đối tác|hợp đồng|dự án|họp|báo cáo|kế hoạch|phỏng vấn|ứng tuyển|tuyển dụng|thăng chức|sa thải|nghỉ việc|nghỉ hưu|làm thêm|kinh doanh|thương lượng|đàm phán|cạnh tranh|chuyên môn|kinh nghiệm|năng lực|hiệu suất|company|enterprise|business|career|job|work|employee|boss|manager|colleague|client|customer|contract|project|meeting|report|recruit|resume|promote|retire|negotiate|compete|efficiency|factory|industry)\b/i,
  },
  {
    topic: 'Giáo dục & Học tập',
    re: /\b(học|trường|đại học|giáo dục|giáo viên|thầy|cô|học sinh|sinh viên|nghiên cứu|luận văn|bài tập|kiểm tra|thi|điểm|bằng cấp|tốt nghiệp|chuyên ngành|kiến thức|sách|từ điển|thư viện|phòng thí nghiệm|khóa học|bài giảng|chứng chỉ|ôn tập|ghi nhớ|dịch|ngữ pháp|từ vựng|chữ|câu|đoạn|viết|đọc|hiểu|school|university|education|teacher|student|study|research|thesis|exam|test|grade|graduate|major|knowledge|book|dictionary|library|course|lecture|grammar|vocabulary|translate|textbook|homework|pencil|chalk)\b/i,
  },
  {
    topic: 'Xã hội & Pháp luật',
    re: /\b(xã hội|pháp luật|luật|quy định|chính phủ|chính trị|quốc gia|nhân dân|công dân|quyền|nghĩa vụ|trách nhiệm|tòa án|cảnh sát|tội phạm|vi phạm|trừng phạt|phạt|kiện|bằng chứng|công bằng|bình đẳng|tự do|hòa bình|chiến tranh|quân đội|xâm lược|biểu tình|bầu cử|thuế|dân số|thất nghiệp|từ thiện|cộng đồng|trật tự|an toàn|society|social|law|legal|rule|regulation|government|politics|nation|citizen|right|duty|court|police|crime|punish|evidence|fair|equal|freedom|peace|war|army|invade|election|charity|community|safety)\b/i,
  },
  {
    topic: 'Văn hóa & Nghệ thuật',
    re: /\b(văn hóa|nghệ thuật|âm nhạc|bài hát|nhạc cụ|hội họa|tranh|vẽ|điêu khắc|kiến trúc|văn học|thơ|tiểu thuyết|truyện|phim|kịch|sân khấu|diễn viên|đạo diễn|triển lãm|bảo tàng|lịch sử|truyền thống|phong tục|tập quán|lễ hội|tôn giáo|triết học|thẩm mỹ|thiết kế|nhiếp ảnh|nhảy|múa|culture|art|music|song|instrument|paint|draw|sculpture|architecture|literature|poem|novel|story|movie|film|theater|actor|director|exhibition|museum|history|tradition|custom|festival|religion|philosophy|design|dance|classic)\b/i,
  },
  {
    topic: 'Thiên nhiên & Môi trường',
    re: /\b(thiên nhiên|môi trường|trái đất|vũ trụ|bầu trời|mặt trời|mặt trăng|sao|mây|mưa|gió|tuyết|sấm|chớp|bão|lũ|hạn hán|động đất|núi|biển|sông|hồ|rừng|sa mạc|đảo|bờ|đất|đá|cát|cây|hoa|cỏ|lá|động vật|chim|cá|rắn|hổ|gấu trúc|côn trùng|khí hậu|thời tiết|nhiệt độ|ô nhiễm|tài nguyên|năng lượng|tái chế|sinh thái|nature|environment|earth|sky|sun|moon|star|cloud|rain|wind|snow|thunder|storm|flood|earthquake|mountain|sea|ocean|river|lake|forest|desert|island|coast|soil|rock|sand|tree|flower|grass|animal|bird|snake|panda|tiger|insect|climate|weather|pollution|resource|energy|ecology)\b/i,
  },
  {
    topic: 'Thời gian & Không gian',
    re: /\b(thời gian|lúc|khi|hiện tại|quá khứ|tương lai|sớm|muộn|nhanh|chậm|tạm thời|vĩnh viễn|thường xuyên|thỉnh thoảng|lập tức|ngay|vừa mới|cuối cùng|ban đầu|thế kỷ|niên đại|thời đại|thời kỳ|giai đoạn|lịch|âm lịch|giờ|phút|giây|không gian|vị trí|hướng|phía|bên|trên|dưới|trong|ngoài|giữa|cạnh|gần|xa|rộng|hẹp|dài|ngắn|cao|thấp|sâu|nông|time|past|future|present|early|late|temporary|permanent|forever|century|era|period|schedule|calendar|space|position|direction|inside|outside|between|beside|distance|area|surface|corner)\b/i,
  },
  {
    topic: 'Giao tiếp & Ứng xử',
    re: /\b(nói|kể|bảo|hỏi|trả lời|thảo luận|tranh luận|giải thích|giới thiệu|khuyên|nhắc|dặn|hứa|từ chối|đồng ý|chào|cảm ơn|xin lỗi|chúc|khen|chê|phê bình|khiếu nại|đề nghị|yêu cầu|xin|mời|đón|tiễn|liên hệ|thông báo|tuyên bố|trò chuyện|tán gẫu|nói đùa|cười|khóc|vỗ tay|gật đầu|lắc đầu|lịch sự|lễ phép|tôn trọng|hiểu lầm|speak|talk|say|tell|ask|answer|discuss|debate|explain|introduce|advise|remind|promise|refuse|agree|greet|thank|apologize|praise|criticize|complain|suggest|request|invite|contact|announce|chat|joke|polite|respect|misunderstand|whisper|shout)\b/i,
  },
  {
    topic: 'Cảm xúc & Tính cách',
    re: /\b(vui|buồn|giận|tức|sợ|lo|hồi hộp|ngạc nhiên|thất vọng|hối hận|tự hào|xấu hổ|ghen|ghét|yêu|thích|nhớ|cảm động|biết ơn|thoải mái|căng thẳng|mệt|chán|hứng thú|lạc quan|bi quan|tự tin|khiêm tốn|kiêu ngạo|dũng cảm|nhát|chăm chỉ|lười|trung thực|hiền|tốt bụng|nhiệt tình|kiên nhẫn|cẩn thận|vội|thông minh|ngốc|nóng tính|dịu dàng|happy|sad|angry|afraid|fear|worry|nervous|surprised|disappointed|regret|proud|shy|embarrassed|jealous|hate|love|miss|touched|grateful|comfortable|stress|bored|optimistic|confident|modest|brave|diligent|lazy|honest|kind|enthusiastic|patient|careful|mood|emotion|feeling|personality|temper)\b/i,
  },
  {
    topic: 'Đời sống & Gia đình',
    re: /\b(gia đình|bố|mẹ|cha|ông|bà|cậu|chú|bác|cô|dì|anh|chị|em|vợ|chồng|con|cháu|họ hàng|hàng xóm|bạn bè|kết hôn|ly hôn|đám cưới|sinh nhật|nhà|phòng|ban công|cửa|khóa|chìa khóa|bàn|ghế|giường|tủ|gương|đèn|điện|nước|rác|dọn dẹp|giặt|rửa|ngủ|nghỉ|thức|tắm|trang điểm|cạo râu|đồ chơi|thú cưng|chó|mèo|bưu điện|gửi thư|phong bì|quà|family|parent|father|mother|uncle|aunt|husband|wife|child|relative|neighbor|friend|marry|wedding|divorce|birthday|house|home|room|balcony|door|lock|key|furniture|table|chair|bed|lamp|clean|wash|sleep|wake|bath|toy|pet|gift|envelope|daily life)\b/i,
  },
];

const FUNC_POS = new Set(['d', 'c', 'p', 'u', 'y', 'e', 'o', 'r', 'm', 'q', 'f', 't']);
const VERB_POS = new Set(['v', 'vd', 'vn', 'vg']);

function classifyWord(w) {
  const text = `${w.vi || ''} | ${w.en || ''}`;
  const pos = Array.isArray(w.pos) ? w.pos : [];

  // Function words (pure adverbs/conjunctions/prepositions/particles) check first if not strongly topical
  const primaryPos = pos[0] || '';
  if (
    pos.length > 0 &&
    pos.every((p) => FUNC_POS.has(p)) &&
    !/(thời gian|lúc|sớm|muộn|phía|bên|hướng|tháng|năm|ngày)/.test(text)
  ) {
    return 'Phó từ & Liên từ HSK 5';
  }

  for (const rule of RULES) {
    if (rule.re.test(text)) return rule.topic;
  }

  if (primaryPos === 't' || primaryPos === 'f' || primaryPos === 's') {
    return 'Thời gian & Không gian';
  }
  if (FUNC_POS.has(primaryPos)) {
    return 'Phó từ & Liên từ HSK 5';
  }
  if (primaryPos === 'a' || primaryPos === 'ad' || primaryPos === 'an' || primaryPos === 'b' || primaryPos === 'z') {
    return 'Cảm xúc & Tính cách';
  }
  if (VERB_POS.has(primaryPos) || pos.includes('v')) {
    return 'Động từ hành động chung';
  }
  return 'Đời sống & Gia đình';
}

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(DATA_PATH, 'utf8'), ctx);
const payload = ctx.window.HSK5_DATA;

const counts = Object.fromEntries(TOPICS.map((t) => [t, 0]));
payload.words = payload.words.map((w) => {
  const topic = classifyWord(w);
  counts[topic] = (counts[topic] || 0) + 1;
  return { ...w, topic };
});
payload.meta.topics = TOPICS;

const header = `// Generated by scripts/build-data.mjs + scripts/tag-topics.mjs — do not edit by hand.\n// Sources: drkameleon/complete-hsk-vocabulary (MIT) + ph0ngp/CVDICT (CC BY-SA 4.0).\n`;
fs.writeFileSync(DATA_PATH, `${header}window.HSK5_DATA = ${JSON.stringify(payload)};\n`, 'utf8');

console.log('Total words:', payload.words.length);
console.log('Topic distribution:');
for (const t of TOPICS) {
  console.log(`  ${t.padEnd(28)}: ${counts[t]}`);
}
