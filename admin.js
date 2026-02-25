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

    // LocalStorageからデータを取得しつつデモ用データもマージする
    function loadHistory() {
        try {
            const histStr = localStorage.getItem('daiko_booking_history');
            const realHistory = histStr ? JSON.parse(histStr) : [];
            const dummyHistory = generateDummyData();
            // 実際の予約とモック用テストデータを結合
            state.history = [...realHistory, ...dummyHistory];
        } catch (e) {
            console.error('Failed to parse history', e);
            state.history = generateDummyData();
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

    // デモ・テスト用のダミーデータ生成ロジック
    // カレンダーの見た目を埋めるために、現在の月とその前後1ヶ月分の架空の予約を生成します
    function generateDummyData() {
        const names = ["テスト 太郎", "デモ 花子", "予約 一郎", "サンプル 裕子", "代行 健太"];
        const places = ["東京駅", "新宿駅", "渋谷駅", "池袋駅", "品川駅", "六本木駅", "銀座駅", "上野駅"];
        const dummy = [];

        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth();

        // 前月、今月、来月の3ヶ月分生成
        for (let mOffset = -1; mOffset <= 1; mOffset++) {
            const year = currentYear;
            // JavaScriptのDateは月が12を超えたりマイナスになったりしても自動で年またぎを補正します
            const month = currentMonth + mOffset;

            // その月の日数
            const numDays = new Date(year, month + 1, 0).getDate();

            for (let d = 1; d <= numDays; d++) {
                // ランダムだと月切り替え等でデータが変動して不自然になるので、日付ベースで予約数を固定化（1件〜5件）
                const numBookings = ((d * 7 + month * 3) % 5) + 1;

                for (let i = 0; i < numBookings; i++) {
                    const dateObj = new Date(year, month, d);
                    const dateStr = getIsoDateString(dateObj);

                    // 時間
                    const hour = 18 + ((d + i) % 6); // 18:00 ~ 23:00
                    const min = i % 2 === 0 ? "00" : "30";
                    const timeStr = `${hour}:${min}`;

                    const name = names[(d + i) % names.length];
                    const pickup = places[(d * 2 + i) % places.length];
                    const dropoff = places[(d * 3 + i + 1) % places.length];

                    dummy.push({
                        id: `dummy-${dateStr}-${i}`,
                        createdAt: `${dateStr}T10:00:00.000Z`,
                        pickup: { text: pickup },
                        dropoff: { text: dropoff },
                        pickupTime: { time: timeStr },
                        customer: {
                            name: `${name} (※テスト)`,
                            phone: `090-${Math.floor(1000 + ((d + i) * 123) % 9000)}-${Math.floor(1000 + ((d * i) * 456) % 9000)}`
                        },
                        status: 'booked'
                    });
                }
            }
        }
        return dummy;
    }
});
