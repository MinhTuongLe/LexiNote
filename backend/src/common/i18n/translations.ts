export const translations: Record<string, Record<string, string>> = {
  vi: {
    'error.auth.invalid_credentials': 'Email hoặc mật khẩu không chính xác! ❌',
    'error.auth.email_not_found': 'Email không tồn tại! 📧',
    'error.auth.wrong_password': 'Mật khẩu không chính xác! ❌',
    'error.auth.unverified_email': 'Vui lòng xác thực email để đăng nhập! 📧',
    'error.auth.missing_fields': 'Vui lòng điền đầy đủ thông tin! 🐰',
    'error.auth.password_too_short': 'Mật khẩu phải dài ít nhất 6 ký tự! 🔑',
    'error.auth.email_exists': 'Email này đã được sử dụng! 😿',
    'error.auth.refresh_required': 'Refresh token là bắt buộc! 🔄',
    'error.auth.invalid_refresh':
      'Refresh token không hợp lệ hoặc đã hết hạn! ❌',
    'error.auth.invalid_token_structure': 'Cấu trúc token không hợp lệ! ❌',
    'error.auth.invalid_token': 'Phiên đăng nhập không hợp lệ! ❌',
    'error.auth.session_expired_not_found':
      'Phiên đăng nhập hết hạn hoặc không tìm thấy người dùng! 🏜️',
    'error.auth.session_expired': 'Phiên đăng nhập đã hết hạn! ⏰',
    'error.auth.token_theft':
      'Cảnh báo bảo mật: Phát hiện nghi vấn đánh cắp token. Tất cả phiên đăng nhập đã bị hủy! 🔒',
    'error.auth.user_not_found': 'Không tìm thấy người dùng! 🏜️',
    'error.auth.already_verified': 'E-mail đã được xác thực trước đó! ✨',
    'error.auth.verification_expired':
      'Mã xác thực đã hết hạn! Vui lòng yêu cầu mã mới. ⏰',
    'error.auth.invalid_verification': 'Mã xác thực không chính xác! ❌',
    'error.auth.email_required': 'Vui lòng nhập E-mail! 📧',
    'error.auth.invalid_reset_request':
      'Yêu cầu đặt lại mật khẩu không hợp lệ! ❌',
    'error.auth.reset_expired':
      'Mã khôi phục đã hết hạn! Vui lòng yêu cầu mã mới. ⏰',
    'error.auth.invalid_reset_code': 'Mã khôi phục không chính xác! ❌',
    'error.auth.current_new_password_required':
      'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới! 🔑',
    'error.auth.wrong_current_password':
      'Mật khẩu hiện tại không chính xác! ❌',
    'error.auth.nothing_to_update': 'Không có thông tin nào để cập nhật! 🤔',
    'error.auth.invalid_full_name': 'Họ tên phải có ít nhất 2 ký tự! ✏️',
    'error.auth.not_admin_access': 'Tài khoản không có quyền quản trị viên! 🚫',
    'error.auth.account_deactivated': 'Tài khoản của bạn đã bị vô hiệu hóa! 🔒',
    'error.auth.account_inactive':
      'Tài khoản chưa được kích hoạt hoặc đang bị tạm khóa! 🔒',
    'error.auth.unauthorized':
      'Phiên đăng nhập không hợp lệ hoặc không có quyền truy cập! 🚫',
    'error.auth.same_email':
      'Email mới phải khác với địa chỉ email hiện tại! 📧',
    'error.auth.session_not_found': 'Không tìm thấy phiên đăng nhập! 🏜️',
    'error.auth.email_change_not_requested':
      'Chưa có yêu cầu đổi sang địa chỉ email này! ❌',

    'error.word.not_found': 'Không tìm thấy từ vựng',
    'error.word.no_ids': 'Không có ID từ vựng nào được cung cấp',
    'error.word.required': 'Vui lòng nhập đầy đủ từ vựng và nghĩa tiếng Việt!',
    'error.word.duplicate': 'Từ vựng này đã tồn tại trong thư viện của bạn!',

    'error.review.not_found': 'Không tìm thấy phiên ôn tập',

    'success.auth.registered':
      'Tạo tài khoản thành công! Vui lòng kiểm tra email để lấy mã xác thực. 📧',
    'success.auth.verified': 'Xác thực tài khoản thành công! 🎉',
    'success.auth.reset_code_generated':
      'Mã khôi phục đã được tạo! Vui lòng kiểm tra email để đặt lại mật khẩu. 🔑',
    'success.auth.password_reset':
      'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay. 🎉',
    'success.auth.password_changed': 'Thay đổi mật khẩu thành công! 🎉',
    'success.auth.resend_verification':
      'Mã xác thực mới đã được gửi đến email của bạn! 📧',
    'success.auth.profile_updated': 'Cập nhật hồ sơ thành công! ✨',
    'success.auth.logged_out': 'Đăng xuất thành công! 👋',
    'success.auth.email_change_requested':
      'Mã xác thực đã được gửi tới địa chỉ email mới của bạn! 📧',
    'success.auth.email_changed':
      'Đổi địa chỉ email thành công! Các thiết bị khác đã được đăng xuất. ✨',
    'success.auth.session_revoked': 'Đã thu hồi phiên đăng nhập thành công! 🔒',
    'success.auth.other_sessions_revoked':
      'Đã đăng xuất tất cả các thiết bị khác thành công! 🔒',

    'message.auth.reset_code_masked':
      'Nếu tài khoản tồn tại, mã xác thực đã được tạo! 📬',
  },
  en: {
    'error.auth.invalid_credentials': 'Invalid email or password! ❌',
    'error.auth.email_not_found': 'Email does not exist! 📧',
    'error.auth.wrong_password': 'Incorrect password! ❌',
    'error.auth.unverified_email': 'Please verify your email to login! 📧',
    'error.auth.missing_fields': 'Missing required fields! 🐰',
    'error.auth.password_too_short':
      'Password must be at least 6 characters! 🔑',
    'error.auth.email_exists': 'E-mail already registered! 😿',
    'error.auth.refresh_required': 'Refresh token is required! 🔄',
    'error.auth.invalid_refresh': 'Invalid or expired refresh token! ❌',
    'error.auth.invalid_token_structure': 'Invalid token structure! ❌',
    'error.auth.invalid_token': 'Invalid authentication token! ❌',
    'error.auth.session_expired_not_found':
      'Session expired or user not found! 🏜️',
    'error.auth.session_expired': 'Session expired! ⏰',
    'error.auth.token_theft':
      'Security alert: Potential token theft. All sessions invalidated! 🔒',
    'error.auth.user_not_found': 'User not found! 🏜️',
    'error.auth.already_verified': 'E-mail is already verified! ✨',
    'error.auth.verification_expired':
      'Verification code has expired! Please request a new one. ⏰',
    'error.auth.invalid_verification': 'Invalid verification code! ❌',
    'error.auth.email_required': 'E-mail is required! 📧',
    'error.auth.invalid_reset_request': 'Invalid reset request! ❌',
    'error.auth.reset_expired':
      'Reset code has expired! Please request a new one. ⏰',
    'error.auth.invalid_reset_code': 'Invalid reset code! ❌',
    'error.auth.current_new_password_required':
      'Current and new password required! 🔑',
    'error.auth.wrong_current_password': 'Current password is incorrect! ❌',
    'error.auth.nothing_to_update': 'Nothing to update! 🤔',
    'error.auth.invalid_full_name':
      'Full name must be at least 2 characters! ✏️',
    'error.auth.not_admin_access':
      'Access denied. Administrator privileges required! 🚫',
    'error.auth.account_deactivated': 'Your account has been deactivated! 🔒',
    'error.auth.account_inactive':
      'Account is inactive or has been suspended! 🔒',
    'error.auth.unauthorized': 'Unauthorized access! 🚫',
    'error.auth.same_email':
      'New email address must be different from your current email! 📧',
    'error.auth.session_not_found': 'Session not found! 🏜️',
    'error.auth.email_change_not_requested':
      'No pending email change request for this address! ❌',

    'error.word.not_found': 'Word not found',
    'error.word.no_ids': 'No word IDs provided',
    'error.word.required': 'Word and Vietnamese meaning are required!',
    'error.word.duplicate': 'This word already exists in your library!',

    'error.review.not_found': 'Review session not found',

    'success.auth.registered':
      'Account created! Please check your email for the verification code. 📧',
    'success.auth.verified': 'Account verified successfully! 🎉',
    'success.auth.reset_code_generated':
      'Reset code generated! Please check your email to reset your password. 🔑',
    'success.auth.password_reset':
      'Password reset successfully! You can now login. 🎉',
    'success.auth.password_changed': 'Password changed successfully! 🎉',
    'success.auth.resend_verification':
      'A new verification code has been sent to your email! 📧',
    'success.auth.profile_updated': 'Profile updated successfully! ✨',
    'success.auth.logged_out': 'Logged out successfully! 👋',
    'success.auth.email_change_requested':
      'A verification code has been sent to your new email address! 📧',
    'success.auth.email_changed':
      'Email address updated! Other sessions have been signed out. ✨',
    'success.auth.session_revoked': 'Session revoked successfully! 🔒',
    'success.auth.other_sessions_revoked':
      'Signed out from all other devices successfully! 🔒',

    'message.auth.reset_code_masked':
      'If an account with that email exists, a reset code has been generated! 📬',
  },
};
