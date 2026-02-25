document.addEventListener('DOMContentLoaded', () => {
    // State
    const state = {
        currentDate: new Date(),
        selectedDate: new Date(),
        history: [],
        todayBookingsCount: 0,
        activeCarsCount: 0
    };

    // Elements
    const calendarMonthYear = document.getElementById('calendar-month-year');
    const calendarBody = document.getElementById('calendar-body');
    const bookingListBody = document.getElementById('booking-list-body');
    const selectedDateTitle = document.getElementById('selected-date-title');
    const activeCarsEl = document.getElementById('active-cars');
    const todayBookingsEl = document.getElementById('today-bookings');
    const headerDateDisplay = document.getElementById('current-date-display');

    // Init
    initAdmin();

    function initAdmin() {
        // 現在日付の設定
        const now = new Date();
        headerDateDisplay.textContent = formatDateJp(now);

        // データの読み込み
        loadHistory();

        // ダッシュボード上部の初期化
        updateDashboardStats();

        // カレンダー初期描画
        renderCalendar();

        // リスト初期描画（今日）
        renderBookingList(state.selectedDate);

        // イベントリスナー
        document.getElementById('btn-prev-month').addEventListener('click', () => {
            state.currentDate.setMonth(state.currentDate.getMonth() - 1);
            renderCalendar();
        });

        document.getElementById('btn-next-month').addEventListener('click', () => {
            state.currentDate.setMonth(state.currentDate.getMonth() + 1);
            renderCalendar();
        });

        document.getElementById('btn-refresh').addEventListener('click', () => {
            loadHistory();
            updateDashboardStats();
            renderCalendar();
            renderBookingList(state.selectedDate);
        });
    }

    // LocalStorageからデータを取得
    function loadHistory() {
        try {
            const histStr = localStorage.getItem('daiko_booking_history');
            if (histStr) {
                state.history = JSON.parse(histStr);
            } else {
                state.history = [];
            }
        } catch (e) {
            console.error('Failed to parse history', e);
            state.history = [];
        }
    }

    // ダッシュボード集計パネルの更新
    function updateDashboardStats() {
        const todayStr = getIsoDateString(new Date()); // YYYY-MM-DD

        // 本日の総予約数
        const todaysBookings = state.history.filter(b => {
            if (!b.createdAt) return false;
            return b.createdAt.startsWith(todayStr); // 保存フォーマット(ISO)の先頭一致
        });

        state.todayBookingsCount = todaysBookings.length;
        todayBookingsEl.textContent = state.todayBookingsCount;

        // 【デモ用】稼働台数のモック生成（本日の予約数に基づいてそれっぽく変動させる）
        // 実際のアプリではサーバー・GPS連携などで取得する値
        const baseCars = 3;
        const randomFactor = Math.floor(Math.random() * 3); // 0〜2
        state.activeCarsCount = baseCars + Math.floor(state.todayBookingsCount / 2) + randomFactor;

        activeCarsEl.textContent = state.activeCarsCount;
    }

    // カレンダーの描画
    function renderCalendar() {
        const year = state.currentDate.getFullYear();
        const month = state.currentDate.getMonth(); // 0-based

        calendarMonthYear.textContent = `${year}年${month + 1}月`;
        calendarBody.innerHTML = '';

        // 月の最初の日と最後の日
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);

        // 最初の日が何曜日か (0:日 ~ 6:土)
        const startingDay = firstDay.getDay();
        const totalDays = lastDay.getDate();

        let date = 1;

        // 最大6週
        for (let i = 0; i < 6; i++) {
            const row = document.createElement('tr');

            for (let j = 0; j < 7; j++) {
                const cell = document.createElement('td');

                if (i === 0 && j < startingDay) {
                    // 空白セル
                    cell.innerHTML = '<div class="cal-day empty"></div>';
                } else if (date > totalDays) {
                    // 月末以降の空白セル
                    cell.innerHTML = '<div class="cal-day empty"></div>';
                } else {
                    // 日付セル
                    const cellDate = new Date(year, month, date);
                    const isSelected = isSameDate(cellDate, state.selectedDate);

                    // その日にデータがあるかチェック
                    const dateStr = getIsoDateString(cellDate);
                    const hasData = state.history.some(b => b.createdAt && b.createdAt.startsWith(dateStr));

                    const classList = ['cal-day'];
                    if (isSelected) classList.push('selected');
                    if (hasData) classList.push('has-data');

                    const div = document.createElement('div');
                    div.className = classList.join(' ');
                    div.textContent = date;

                    // 日付クリックイベント
                    const bindDate = new Date(cellDate); // closure issue prep
                    div.addEventListener('click', () => {
                        state.selectedDate = bindDate;
                        renderCalendar(); // 選択状態を更新
                        renderBookingList(bindDate); // テーブルを更新
                    });

                    cell.appendChild(div);
                    date++;
                }
                row.appendChild(cell);
            }
            calendarBody.appendChild(row);
            if (date > totalDays) break;
        }
    }

    // 予約一覧テーブルの描画
    function renderBookingList(targetDate) {
        selectedDateTitle.textContent = `(${formatDateJp(targetDate)})`;
        bookingListBody.innerHTML = '';

        const dateStr = getIsoDateString(targetDate);

        // 該当日のデータを抽出して時間順（古い順、または新しい順）にする
        // ここでは便宜上、新しい順(historyの並び順に準拠)のままにする
        const targetBookings = state.history.filter(b => b.createdAt && b.createdAt.startsWith(dateStr));

        if (targetBookings.length === 0) {
            bookingListBody.innerHTML = `<tr><td colspan="6" class="empty-state">この日の予約データはありません</td></tr>`;
            return;
        }

        // 表示用DOM生成
        targetBookings.forEach(booking => {
            const tr = document.createElement('tr');

            // Null安全のためのフォールバック
            const cName = booking.customer?.name || '不明';
            const cPhone = booking.customer?.phone || '不明';
            const pickText = booking.pickup?.text || '不明';
            const dropText = booking.dropoff?.text || '不明';
            const pTime = booking.pickupTime?.time || '--:--';

            tr.innerHTML = `
                <td><strong>${pTime}</strong></td>
                <td>${escapeHtml(cName)}</td>
                <td>${escapeHtml(cPhone)}</td>
                <td>${escapeHtml(pickText)}</td>
                <td>${escapeHtml(dropText)}</td>
                <td><span class="status-badge status-booked">予約済</span></td>
            `;

            bookingListBody.appendChild(tr);
        });
    }

    // --- Utils ---
    function formatDateJp(date) {
        const y = date.getFullYear();
        const m = date.getMonth() + 1;
        const d = date.getDate();
        const days = ['日', '月', '火', '水', '木', '金', '土'];
        const dayStr = days[date.getDay()];
        return `${y}年${m}月${d}日 (${dayStr})`;
    }

    function getIsoDateString(date) {
        const y = date.getFullYear();
        const m = (date.getMonth() + 1).toString().padStart(2, '0');
        const d = date.getDate().toString().padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function isSameDate(d1, d2) {
        return d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate();
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
});
