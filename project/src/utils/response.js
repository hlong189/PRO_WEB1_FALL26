exports.sendSuccess = (res, data = {}, message = 'Thao tác thành công', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

exports.sendError = (res, message = 'Đã xảy ra lỗi', statusCode = 400, errors = []) => {
  return res.status(statusCode).json({
    success: false,
    message,
    errors
  });
};