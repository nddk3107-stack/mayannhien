// src/pages/NotFoundPage.jsx — Trang điều hướng dự phòng (không bao giờ kẹt 404)
export function NotFoundPage({ onHome }) {
  return (
    <section className="vh-container notfound-page">
      <strong className="notfound-code">404</strong>
      <h1 style={{ margin: '8px 0', fontSize: 28 }}>Trang bạn tìm không tồn tại</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: 22 }}>
        Đường dẫn có thể đã được cập nhật. Hãy quay lại trang chủ Mây An Nhiên Hotel để tiếp tục đặt phòng.
      </p>
      <button type="button" className="vh-btn-teal" onClick={onHome}>
        Về Trang Chủ
      </button>
    </section>
  )
}

export default NotFoundPage
