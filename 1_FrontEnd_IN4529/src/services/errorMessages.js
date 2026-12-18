// ============================================================================
// errorMessages.js — Bộ lọc thông báo lỗi thân thiện cho người dùng cuối
// Tuyệt đối KHÔNG hiển thị lỗi kỹ thuật / stack trace / JS ReferenceError / HTTP 4xx-5xx thô.
// ============================================================================

const TECHNICAL_PATTERNS = [
  /is not defined/i,
  /is not a function/i,
  /cannot read propert/i,
  /cannot set propert/i,
  /undefined is not/i,
  /null is not/i,
  /referenceerror|typeerror|syntaxerror|rangeerror/i,
  /request failed with status code/i,
  /network error/i,
  /timeout of \d+ms/i,
  /econnaborted|econnrefused|err_network|err_bad_/i,
  /unexpected token|unexpected end of json/i,
  /npgsql|postgres|sqlite|entity framework|dbupdate/i,
  /nullreferenceexception|invalidoperationexception|argumentexception/i,
  /object reference not set/i,
  /the json value could not be converted/i,
  /one or more validation errors occurred/i,
  /internal server error/i,
];

function isTechnicalMessage(msg) {
  if (!msg || typeof msg !== 'string') return true;
  const trimmed = msg.trim();
  if (!trimmed) return true;
  return TECHNICAL_PATTERNS.some(re => re.test(trimmed));
}

export function toUserFriendlyError(err, fallback = 'Thao tác chưa thể thực hiện lúc này. Vui lòng thử lại sau!') {
  if (typeof console !== 'undefined' && err) {
    console.error('[WordFarm Error]', err);
  }

  // 1. Ưu tiên thông báo tiếng Việt có chủ đích từ Backend (RFC 9457 detail)
  const serverDetail = err?.response?.data?.detail;
  if (typeof serverDetail === 'string' && serverDetail.trim() && !isTechnicalMessage(serverDetail)) {
    return serverDetail.trim();
  }

  // 2. Nếu là lỗi HTTP từ server không có detail thân thiện -> dịch theo mã trạng thái
  const status = err?.response?.status;
  if (status === 400) return 'Dữ liệu nhập vào chưa hợp lệ hoặc vượt quá giới hạn cho phép. Vui lòng kiểm tra lại!';
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục!';
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này!';
  if (status === 404) return 'Không tìm thấy dữ liệu yêu cầu!';
  if (status === 409) return 'Dữ liệu vừa được cập nhật ở nơi khác. Vui lòng thử lại!';
  if (status === 422) return 'Thao tác không thể thực hiện ở trạng thái hiện tại. Vui lòng kiểm tra lại!';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại!';
  if (status >= 500) return 'Hệ thống đang bận hoặc bảo trì tạm thời. Vui lòng thử lại sau ít phút!';

  // 3. Lỗi mạng / quá thời gian phản hồi
  const rawMsg = typeof err === 'string' ? err : (err?.message || '');
  if (/network error|err_network|econnrefused/i.test(rawMsg)) {
    return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại!';
  }
  if (/timeout|econnaborted/i.test(rawMsg)) {
    return 'Máy chủ phản hồi chậm. Vui lòng thử lại sau giây lát!';
  }

  // 4. Lỗi nghiệp vụ tiếng Việt tự ném ở client (VD: "Không đủ Vàng!", "Túi đồ đã đầy!")
  if (rawMsg && !isTechnicalMessage(rawMsg)) {
    return rawMsg.trim();
  }

  // 5. Mọi lỗi kỹ thuật JS/hệ thống khác -> che hoàn toàn, trả thông báo thân thiện!
  return fallback;
}
