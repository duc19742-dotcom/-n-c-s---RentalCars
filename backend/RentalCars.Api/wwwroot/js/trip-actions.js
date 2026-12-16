// Bộ điều phối hành động của trang chuyến. Mỗi nhóm chức năng có file đăng ký riêng.
const TripFeatureActions = {
    handlers: new Map(),
    register(actions, handler) {
        for (const action of actions) this.handlers.set(action, handler);
    },
    async run(action, id, booking, extra = {}) {
        const handler = this.handlers.get(action);
        if (!handler) throw new Error("Không tìm thấy chức năng xử lý");
        return handler(action, id, { bookingId: booking.id, booking, ...extra });
    },
};
