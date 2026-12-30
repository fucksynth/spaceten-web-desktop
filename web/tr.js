// site interface translation (ru). runs at document start, top frame only.
// translates only known interface strings, never user content.
(() => {
  if (window !== top || location.origin !== "{SITE}") return;
  if (typeof window.__sttr_set === "function") return; // already installed

  let lang = window.__sttr === "ru" ? "ru" : "en";

  // exact strings (trimmed, inner whitespace collapsed) -> russian
  const D = {
    // nav, header, footer
    "Home": "Главная",
    "Apps & Games": "Игры и приложения",
    "Browse": "Люди",
    "Messenger": "Сообщения",
    "Blog": "Блог",
    "Bulletins": "Бюллетени",
    "Forum": "Форум",
    "Layouts": "Лейауты",
    "Favs": "Избранное",
    "Activity": "Активность",
    "Help": "Помощь",
    "LogOut": "Выйти",
    "Logout": "Выйти",
    "LogIn": "Войти",
    "SignUp": "Регистрация",
    "Staff panel": "Панель персонала",
    "❤️ Support us": "❤️ Поддержать",
    "Support us": "Поддержать",
    "Toggle search": "Показать поиск",
    "Navigation menu": "Меню",
    "Site navigation": "Навигация по сайту",
    "Search Users": "Поиск пользователей",
    "Search people...": "Поиск людей...",
    "Search": "Поиск",
    "About": "О сайте",
    "App": "Приложение",
    "Invite": "Пригласить",
    "Shop": "Магазин",
    "Rules": "Правила",
    "Terms": "Условия",
    "Privacy": "Конфиденциальность",
    "Safety": "Безопасность",
    "Support": "Поддержка",
    "Report Abuse": "Пожаловаться",
    "An independent social network.": "Независимая социальная сеть.",
    "All Rights Reserved.": "Все права защищены.",
    "Disclaimer: This is a fan-based project and is not affiliated with MySpace® in any way.": "Это фанатский проект, он никак не связан с MySpace®.",
    "No profile photo": "Нет фото профиля",
    "Awarded to people who donate to SpaceTen or help the project.": "Выдаётся тем, кто поддержал SpaceTen или помогает проекту.",
    "Verified Account": "Подтверждённый аккаунт",
    "Verified account": "Подтверждённый аккаунт",
    "Verified by SpaceTen.": "Подтверждено SpaceTen.",
    "Previous": "Назад",
    "Next": "Далее",
    "Administration": "Администрация",
    "Moderation": "Модерация",
    "Technical support": "Техподдержка",

    // donations
    "Support SpaceTen": "Поддержать SpaceTen",
    "Donations help cover SpaceTen’s server costs.": "Пожертвования помогают оплачивать серверы SpaceTen.",
    "View QR codes": "Показать QR-коды",
    "The donation addresses are currently unavailable.": "Адреса для пожертвований сейчас недоступны.",
    "Try again": "Повторить",
    "Loading donation addresses…": "Загрузка адресов…",
    "The address changed. Check the new address before sending.": "Адрес изменился. Проверьте новый адрес перед отправкой.",
    "Address copied.": "Адрес скопирован.",
    "Could not copy the address. Select and copy it manually.": "Не удалось скопировать адрес. Выделите и скопируйте его вручную.",
    "Could not share the address. Select and copy it manually.": "Не удалось поделиться адресом. Выделите и скопируйте его вручную.",
    "Send only Gram (GRAM) and tokens on the TON network.": "Отправляйте только Gram (GRAM) и токены сети TON.",
    "Send only USDT on the TRON network (TRC20).": "Отправляйте только USDT в сети TRON (TRC20).",
    "Donation address": "Адрес для пожертвований",
    "Copy address": "Скопировать адрес",
    "Share address": "Поделиться адресом",
    "Spaceten is funded by your donations.": "Spaceten живёт на ваши пожертвования.",
    "Donate now »": "Поддержать »",
    "💜 Help us cover the running costs »": "💜 Помогите оплатить работу сайта »",

    // login, signup, captcha
    "CAPTCHA:": "Капча:",
    "CAPTCHA": "Капча",
    "Get a new CAPTCHA": "Новая капча",
    "Confirm your email": "Подтвердите почту",
    "Verify your sign-in": "Подтвердите вход",
    "Enter a current authenticator code or a one-time backup code.": "Введите текущий код из приложения-аутентификатора или одноразовый резервный код.",
    "Email code": "Код из письма",
    "Two-factor code": "Код двухфакторной защиты",
    "Verify": "Подтвердить",
    "Start over": "Начать заново",
    "Hide password": "Скрыть пароль",
    "Show password": "Показать пароль",
    "Create Account": "Создать аккаунт",
    "Member Login": "Вход",
    "Member Login/Signup": "Вход и регистрация",
    "Password reset. Sign in with your new password.": "Пароль сброшен. Войдите с новым паролем.",
    "Your account was deleted.": "Ваш аккаунт удалён.",
    "Contact Support": "Написать в поддержку",
    "E-Mail:": "Почта:",
    "Your Name:": "Ваше имя:",
    "Username: (optional)": "Имя пользователя (необязательно):",
    "Password:": "Пароль:",
    "I agree to the": "Я принимаю",
    "Terms of Service": "Условия использования",
    ", have read the": ", прочитал(а)",
    "Privacy Notice": "Политика конфиденциальности",
    ", and am at least 13 years old.": " и мне уже есть 13 лет.",
    "Remember my E-mail": "Запомнить почту",
    "SIGN UP!": "ЗАРЕГИСТРИРОВАТЬСЯ!",
    "LOGIN": "ВОЙТИ",
    "Log In": "Войти",
    "Login with QR": "Войти по QR",
    "Forgot your password?": "Забыли пароль?",
    "Cool New People": "Новые интересные люди",
    "[view more]": "[ещё]",
    "No tracking • No algorithms • Data protected": "Без слежки • Без алгоритмов • Данные защищены",
    "Indie developer • Own server": "Независимый разработчик • Свой сервер",
    "Occasional maintenance downtimes": "Иногда бывают технические перерывы",
    "Already have an account?": "Уже есть аккаунт?",
    "Log In instead »": "Войти »",
    "New to Spaceten?": "Впервые в Spaceten?",
    "Sign Up instead »": "Зарегистрироваться »",
    "Back to sign in »": "Назад ко входу »",
    "Reset your password": "Сброс пароля",
    "If the address belongs to an eligible account, we’ll send a code. Check your inbox and spam folder.": "Если адрес привязан к аккаунту, мы пришлём код. Проверьте входящие и папку «Спам».",
    "New password": "Новый пароль",
    "Enter a second code if two-factor authentication is enabled.": "Если включена двухфакторная защита, введите второй код.",
    "Email address": "Адрес почты",
    "Reset password": "Сбросить пароль",
    "Send code": "Отправить код",

    // external link page
    "Leaving SpaceTen": "Вы покидаете SpaceTen",
    "You’re opening a site outside SpaceTen. Its content, privacy practices and terms are managed by that site.": "Вы открываете сайт вне SpaceTen. За его содержимое, конфиденциальность и условия отвечает сам этот сайт.",
    "Go back": "Вернуться",
    "Continue to external site »": "Перейти на внешний сайт »",
    "This destination is unavailable.": "Этот адрес недоступен.",
    "Return to SpaceTen": "Вернуться в SpaceTen",

    // generic
    "OK": "ОК",
    "Retry": "Повторить",
    "Loading…": "Загрузка…",
    "Loading": "Загрузка",
    "Save": "Сохранить",
    "Saving…": "Сохранение…",
    "Save Changes": "Сохранить изменения",
    "Save All": "Сохранить всё",
    "Cancel": "Отмена",
    "Close": "Закрыть",
    "Back": "Назад",
    "Edit": "Изменить",
    "edit": "изменить",
    "Delete": "Удалить",
    "delete": "удалить",
    "Remove": "Удалить",
    "Copy": "Копировать",
    "Copied": "Скопировано",
    "Preview": "Предпросмотр",
    "Preview:": "Предпросмотр:",
    "Report": "Пожаловаться",
    "Reply": "Ответить",
    "Send": "Отправить",
    "Accept": "Принять",
    "Decline": "Отклонить",
    "Options": "Параметры",
    "More": "Ещё",
    "Open": "Откройте",
    "Unable to complete this request.": "Не удалось выполнить запрос.",
    "The image could not be processed.": "Не удалось обработать изображение.",
    "Image processing is still pending. Try again in a moment.": "Изображение ещё обрабатывается. Повторите чуть позже.",
    "Connecting…": "Подключение…",
    "Waiting for connection…": "Ожидание соединения…",
    "Connected": "Подключено",
    "Conversation unavailable": "Переписка недоступна",
    "Sign in to continue.": "Войдите, чтобы продолжить.",
    "Log in to continue": "Войдите, чтобы продолжить",
    "Changes saved.": "Изменения сохранены.",
    "Saved.": "Сохранено.",
    "just now": "только что",
    "public": "для всех",
    "friends": "друзья",
    "private": "приватный",

    // notifications / activity
    "sent you a friend request": "отправил(а) вам заявку в друзья",
    "accepted your friend request": "принял(а) вашу заявку в друзья",
    "sent you a relationship request": "отправил(а) вам запрос связи",
    "accepted your relationship request": "принял(а) ваш запрос связи",
    "declined your relationship request": "отклонил(а) ваш запрос связи",
    "mentioned you": "упомянул(а) вас",
    "subscribed to your blog": "подписался(-ась) на ваш блог",
    "replied to your comment": "ответил(а) на ваш комментарий",
    "liked your blog entry": "оценил(а) вашу запись в блоге",
    "liked your bulletin": "оценил(а) ваш бюллетень",
    "liked your forum topic": "оценил(а) вашу тему на форуме",
    "liked your layout": "оценил(а) ваш лейаут",
    "liked your profile": "оценил(а) ваш профиль",
    "liked your post": "оценил(а) ваш пост",
    "commented on your blog entry": "прокомментировал(а) вашу запись в блоге",
    "commented on your bulletin": "прокомментировал(а) ваш бюллетень",
    "commented on your forum topic": "прокомментировал(а) вашу тему на форуме",
    "commented on your layout": "прокомментировал(а) ваш лейаут",
    "commented on your profile": "прокомментировал(а) ваш профиль",
    "commented on your post": "прокомментировал(а) ваш пост",
    "Friends": "Друзья",
    "Relationships": "Связи",
    "Messages": "Сообщения",
    "Notification settings": "Настройки уведомлений",
    "Notification categories": "Категории уведомлений",
    "Manage friend requests": "Заявки в друзья",
    "Manage relationships": "Управлять связями",
    "Mark displayed as read": "Отметить показанные прочитанными",
    "No notifications yet.": "Уведомлений пока нет.",
    "Unread": "Непрочитанные",
    "Load older": "Загрузить ранние",
    "Show sender and message preview": "Показывать отправителя и текст сообщения",
    "Notification settings saved.": "Настройки уведомлений сохранены.",
    "Back to Activity": "Назад к активности",
    "Android push notifications": "Push-уведомления на Android",
    "Android lock-screen privacy settings control whether a preview appears while the phone is locked.": "Показ текста на заблокированном экране зависит от настроек приватности Android.",

    // home dashboard
    "Hello,": "Привет,",
    "Edit Profile": "Редактировать профиль",
    "Edit Status": "Изменить статус",
    "Edit Your Links": "Изменить ссылки",
    "Add/Edit Photo": "Добавить или изменить фото",
    "Manage Blog": "Управление блогом",
    "Account Settings": "Настройки аккаунта",
    "View My:": "Мои разделы:",
    "View my:": "Мои разделы:",
    "Profile": "Профиль",
    "Forum Topics": "Темы форума",
    "Awards": "Награды",
    "Blocks": "Блокировки",
    "Requests": "Заявки",
    "My URL:": "Мой адрес:",
    "My Mail": "Моя почта",
    "New Friend Requests (": "Новые заявки в друзья (",
    "New Friends": "Новые друзья",
    "instant messages": "личные сообщения",
    "[set a status]": "[задать статус]",
    "bulletins": "бюллетени",
    "send message": "написать сообщение",
    "post bulletin": "опубликовать бюллетень",
    "View Your Profile": "Мой профиль",
    "Your Latest Blog Entries [": "Ваши последние записи в блоге [",
    "New Entry": "Новая запись",
    "No blog entries yet.": "Записей в блоге пока нет.",
    "Your Friends:": "Ваши друзья:",
    "Profile Views:": "Просмотры профиля:",
    "Joined:": "С нами с:",
    "Your Bulletins": "Ваши бюллетени",
    "[view all]": "[все]",
    "No bulletins yet.": "Бюллетеней пока нет.",
    "View all friends’ bulletins": "Все бюллетени друзей",
    "Your Blog Subscriptions": "Ваши подписки на блоги",
    "New entries from blogs you subscribe to will appear here.": "Здесь появятся новые записи из блогов, на которые вы подписаны.",
    "Friend Requests": "Заявки в друзья",
    "View All Requests": "Все заявки",
    "Friend Request": "Заявка в друзья",

    // browse / search / friends
    "All Users": "Все пользователи",
    "New People": "Новые люди",
    "Online Users": "Сейчас в сети",
    "ONLINE": "В СЕТИ",
    "Online": "В сети",
    "Offline": "Не в сети",
    "Browse Users": "Люди",
    "Browse filters": "Фильтры",
    "Filter:": "Фильтр:",
    "No profiles found.": "Профили не найдены.",
    "Loading profiles": "Загрузка профилей",
    "Search users...": "Поиск пользователей...",
    "Search Results": "Результаты поиска",
    "Enter a search term above.": "Введите запрос выше.",
    "No users found.": "Пользователи не найдены.",
    "Back to": "Назад в",
    "Search Friends": "Поиск друзей",
    "Search friends...": "Поиск друзей...",
    "Friends (": "Друзья (",
    "No friends found.": "Друзья не найдены.",
    "Sent Requests": "Отправленные заявки",
    "You have": "У вас",
    "No sent requests.": "Отправленных заявок нет.",
    "No new requests.": "Новых заявок нет.",
    "Request Sent": "Заявка отправлена",
    "Cancel Request": "Отменить заявку",
    "Add a Relationship Role": "Добавить связь",
    "Search for the person you want to add a relationship with.": "Найдите человека, с которым хотите добавить связь.",
    "Find a user": "Найти пользователя",
    "Search by name or username": "Поиск по имени или логину",
    "Request a role": "Запросить роль",
    "Incoming Requests": "Входящие заявки",
    "Active Relationships": "Действующие связи",
    "No incoming requests.": "Входящих заявок нет.",
    "No active relationships.": "Действующих связей нет.",
    "Relationship Request": "Запрос связи",
    "Active Relationship": "Действующая связь",
    "End this relationship?": "Разорвать эту связь?",
    "The relationship role will be removed from both profiles.": "Роль будет удалена из обоих профилей.",
    "End relationship": "Разорвать связь",
    "End": "Разорвать",
    "Your Favorites": "Ваше избранное",
    "Your Blocked Users": "Ваши заблокированные",
    "Blocked Users": "Заблокированные",
    "Blocked users": "Заблокированные",
    "Favorites": "Избранное",
    "Click on": "Нажмите",
    "on any profile to": "в любом профиле, чтобы",
    "block a user.": "заблокировать пользователя.",
    "add a user to this list.": "добавить его в этот список.",
    "Favorite Users": "Избранные пользователи",
    "Browse Layouts": "Смотреть лейауты",
    "You haven't blocked any Users yet.": "Вы ещё никого не заблокировали.",
    "You haven't added any Users to your Favorites yet.": "В избранном пока нет пользователей.",
    "View in Layouts": "Открыть в лейаутах",
    "You haven't added any Layouts to your Favorites yet.": "В избранном пока нет лейаутов.",
    "[remove]": "[убрать]",
    "Add Friend": "Добавить в друзья",
    "The person will be able to accept or decline your request.": "Человек сможет принять или отклонить вашу заявку.",
    "Send Request": "Отправить заявку",
    "They will not be able to message you, interact with you, or send friend requests.": "Этот человек не сможет писать вам, взаимодействовать с вами и отправлять заявки в друзья.",
    "Block User": "Заблокировать",
    "Block user": "Заблокировать",
    "Choose a profile first.": "Сначала выберите профиль.",
    "Add to Favorites": "В избранное",
    "Remove from Favorites": "Убрать из избранного",

    // account deletion, 2fa
    "Permanently delete your account?": "Удалить аккаунт навсегда?",
    "Delete account": "Удалить аккаунт",
    "This permanently deletes your profile, posts, and uploads and signs you out on all devices. Private conversations with your account are removed for both participants.": "Профиль, публикации и загрузки будут удалены навсегда, а вы выйдете на всех устройствах. Личные переписки с вашим аккаунтом удалятся у обоих участников.",
    "Current password": "Текущий пароль",
    "Authenticator or backup code": "Код аутентификатора или резервный код",
    "Permanently delete account": "Удалить аккаунт навсегда",
    "Send deletion code": "Отправить код удаления",
    "Request a new code": "Запросить новый код",
    "Delete my account": "Удалить мой аккаунт",
    "Turn off two-factor authentication?": "Отключить двухфакторную защиту?",
    "Existing backup codes will be removed and other devices will be signed out.": "Текущие резервные коды будут удалены, а на других устройствах произойдёт выход.",
    "Turn off two-factor authentication": "Отключить двухфакторную защиту",
    "Replace your backup codes?": "Заменить резервные коды?",
    "Previous backup codes will stop working and other devices will be signed out.": "Старые резервные коды перестанут работать, а на других устройствах произойдёт выход.",
    "Replace backup codes": "Заменить резервные коды",
    "Two-factor authentication is on.": "Двухфакторная защита включена.",
    "Backup codes replaced.": "Резервные коды заменены.",
    "Two-factor authentication is off.": "Двухфакторная защита выключена.",
    "Two-factor authentication": "Двухфакторная защита",
    "On. Sign in with your password and an authenticator or backup code.": "Включена. Вход по паролю и коду из аутентификатора или резервному коду.",
    "Protect your sign-in with a code from an authenticator app.": "Защитите вход кодом из приложения-аутентификатора.",
    "Save your backup codes": "Сохраните резервные коды",
    "Each code works once. Store them somewhere private. This is the only time these codes are shown.": "Каждый код работает один раз. Храните их в надёжном месте. Больше эти коды не покажут.",
    "Backup codes copied.": "Резервные коды скопированы.",
    "Could not copy. Select and copy the codes manually.": "Не удалось скопировать. Выделите и скопируйте коды вручную.",
    "Copy backup codes": "Скопировать резервные коды",
    "I’ve saved my codes": "Я сохранил(а) коды",
    "Scan this QR code in your authenticator app or enter the setup key manually. Then enter the app’s current code.": "Отсканируйте QR-код в приложении-аутентификаторе или введите ключ вручную. Затем введите текущий код из приложения.",
    "Authenticator setup QR code": "QR-код для аутентификатора",
    "Setup key": "Ключ настройки",
    "Authenticator code": "Код аутентификатора",
    "Manage two-factor authentication": "Управление двухфакторной защитой",
    "Enable two-factor authentication": "Включить двухфакторную защиту",
    "Turn off": "Отключить",
    "Replace codes": "Заменить коды",
    "Set up two-factor authentication": "Настроить двухфакторную защиту",
    "Cancel setup": "Отменить настройку",

    // invite
    "Mail": "Почта",
    "Share on X": "Поделиться в X",
    "Share on Facebook": "Поделиться в Facebook",
    "Share on WhatsApp": "Поделиться в WhatsApp",
    "Share on Telegram": "Поделиться в Telegram",
    "Share on Pinterest": "Поделиться в Pinterest",
    "Share on Reddit": "Поделиться в Reddit",
    "Share on LinkedIn": "Поделиться в LinkedIn",
    "Send invitation by email": "Отправить приглашение по почте",
    "Invite your Friends to join SpaceTen!": "Пригласите друзей в SpaceTen!",
    "SpaceTen is more fun together — invite your friends!": "В SpaceTen веселее вместе — зовите друзей!",
    "Invitation message": "Текст приглашения",
    "Share on:": "Поделиться:",
    "Copy profile link": "Скопировать ссылку на профиль",
    "Link copied.": "Ссылка скопирована.",
    "Select and copy the link in the invitation field.": "Выделите и скопируйте ссылку в поле приглашения.",
    "Follow SpaceTen on:": "SpaceTen в соцсетях:",

    // comments, reactions
    "The editing window has closed.": "Время на редактирование истекло.",
    "Comment reactions": "Реакции на комментарий",
    "React to comment": "Реакция на комментарий",
    "React": "Реакция",
    "Choose a reaction": "Выберите реакцию",
    "Write a comment or attach an image.": "Напишите комментарий или прикрепите изображение.",
    "Edit comment": "Изменить комментарий",
    "Reply to": "Ответ для",
    "Write a comment…": "Напишите комментарий…",
    "Attach images (optional, up to 4)": "Прикрепить изображения (необязательно, до 4)",
    "Remove image": "Удалить изображение",
    "Posting…": "Публикация…",
    "Post Reply": "Ответить",
    "Add Comment": "Добавить комментарий",
    "Pinned comment": "Закреплённый комментарий",
    "· Edited": "· изменено",
    "Unpin comment": "Открепить комментарий",
    "Pin comment": "Закрепить комментарий",
    "Delete this comment?": "Удалить этот комментарий?",
    "Delete comment": "Удалить комментарий",
    "Show fewer replies": "Скрыть ответы",
    "Reply pages": "Страницы ответов",
    "Older replies": "Ранние ответы",
    "Newer replies": "Новые ответы",
    "Loading replies": "Загрузка ответов",
    "Comments are closed": "Комментарии закрыты",
    "Log in to comment": "Войдите, чтобы комментировать",
    "Displaying": "Показано",
    "of": "из",
    "comments": "комментариев",
    "View all": "Смотреть все",
    "No comments yet.": "Комментариев пока нет.",
    "No more comments.": "Больше комментариев нет.",
    "Comments": "Комментарии",
    "Comments:": "Комментарии:",
    "Enable Comments": "Включить комментарии",
    "Disable Comments": "Отключить комментарии",
    "Files": "Файлы",
    "Use JPEG, PNG, WebP or GIF images up to 10 MiB.": "Изображения JPEG, PNG, WebP или GIF до 10 МиБ.",
    "Remove an image before adding more.": "Удалите изображение, чтобы добавить другое.",
    "Attached image": "Прикреплённое изображение",
    "Image unavailable": "Изображение недоступно",
    "Retry image": "Загрузить снова",
    "Loading image…": "Загрузка изображения…",
    "Love": "Люблю",
    "Laugh": "Смешно",
    "Surprised": "Удивительно",
    "Sad": "Грустно",
    "Fire": "Огонь",
    "Dislike": "Не нравится",
    "Hundred": "Сто из ста",
    "Like": "Нравится",
    "Unlike": "Убрать лайк",

    // layouts
    "Choose up to twelve tags.": "Выберите до двенадцати тегов.",
    "Title:": "Название:",
    "Tags:": "Теги:",
    "Other tags:": "Другие теги:",
    "Separate tags with commas": "Теги через запятую",
    "Screenshot and images:": "Скриншот и изображения:",
    "Code:": "Код:",
    "Visibility:": "Видимость:",
    "Public": "Для всех",
    "Friends Only": "Только друзья",
    "Friends only": "Только друзья",
    "Private": "Приватно",
    "Share Layout": "Поделиться лейаутом",
    "Popular Layouts": "Популярные лейауты",
    "Recent Layouts": "Новые лейауты",
    "Favorite Layouts": "Избранные лейауты",
    "Back to Layouts": "Назад к лейаутам",
    "View Details": "Подробнее",
    "Delete this layout?": "Удалить этот лейаут?",
    "Delete layout": "Удалить лейаут",
    "Back to Layout": "Назад к лейауту",
    "View:": "Вид:",
    "Popular Tags:": "Популярные теги:",
    "No tags yet.": "Тегов пока нет.",
    "Here you can discover Spaceten Layouts (Designs), add them to your Profile and share your own creations!": "Здесь можно найти лейауты (оформления) Spaceten, добавить их в свой профиль и поделиться своими!",
    "Share a Layout": "Поделиться лейаутом",
    "My Layouts": "Мои лейауты",
    "No layouts found.": "Лейауты не найдены.",
    "Share a new Layout": "Поделиться новым лейаутом",
    "On Spaceten, you can edit the Layout of your Profile however you like.": "В Spaceten оформление профиля можно менять как угодно.",
    "Layouts are coded in HTML and CSS. If you created a custom Layout and want to share it, use this form.": "Лейауты пишутся на HTML и CSS. Если вы сделали свой лейаут и хотите им поделиться, используйте эту форму.",
    "Edit my Layout": "Изменить мой лейаут",
    "Share a Layout I created": "Поделиться своим лейаутом",
    "click on the image for a larger preview": "нажмите на картинку, чтобы увеличить",
    "Layout code": "Код лейаута",
    "Copy code": "Скопировать код",
    "Use on my profile": "Применить в профиле",
    "You can also paste this code into About me or HTML/CSS Code in your profile editor.": "Этот код можно также вставить в «О себе» или «HTML/CSS-код» в редакторе профиля.",

    // blog, bulletins, forum
    "New Blog Entry": "Новая запись",
    "Report Blog Entry": "Пожаловаться на запись",
    "New Bulletin": "Новый бюллетень",
    "Report Bulletin": "Пожаловаться на бюллетень",
    "New Forum Topic": "Новая тема",
    "Report Topic": "Пожаловаться на тему",
    "Top Entries": "Лучшие записи",
    "Recent Entries": "Свежие записи",
    "Subscriptions": "Подписки",
    "My Entries": "Мои записи",
    "Top Bulletins": "Лучшие бюллетени",
    "Recent Bulletins": "Свежие бюллетени",
    "Friends’ Bulletins": "Бюллетени друзей",
    "My Bulletins": "Мои бюллетени",
    "View Profile": "Открыть профиль",
    "View Blog": "Открыть блог",
    "My Topics": "Мои темы",
    "Top Topics": "Лучшие темы",
    "Recent Topics": "Свежие темы",
    "Categories:": "Категории:",
    "The SpaceTen Forums are a place where you can post topics to discuss with others!": "Форумы SpaceTen — место, где можно создавать темы и обсуждать их с другими!",
    "Expired": "Срок истёк",
    "Blog Entry": "Запись в блоге",
    "Bulletin": "Бюллетень",
    "Category:": "Категория:",
    "Category": "Категория",
    "General": "Общее",
    "Continue Reading": "Читать дальше",
    "[Edit]": "[Изменить]",
    "[Delete]": "[Удалить]",
    "Unsubscribe from Blog": "Отписаться от блога",
    "Subscribe to Blog": "Подписаться на блог",
    "Sign in to subscribe": "Войдите, чтобы подписаться",
    "Blogs": "Блоги",
    "SpaceTen Forums": "Форумы SpaceTen",
    "My Forum Topics": "Мои темы на форуме",
    "View Full Profile": "Полный профиль",
    "Create a new Entry": "Новая запись",
    "View My Public Blog": "Мой публичный блог",
    "You haven't posted any blog entries yet.": "Вы ещё не публиковали записей в блоге.",
    "Create your first entry now!": "Создайте первую запись!",
    "Delete this blog entry?": "Удалить эту запись?",
    "Delete this bulletin?": "Удалить этот бюллетень?",
    "Delete this topic?": "Удалить эту тему?",
    "Delete entry": "Удалить запись",
    "Delete blog entry": "Удалить запись",
    "Delete bulletin": "Удалить бюллетень",
    "Delete topic": "Удалить тему",
    "| Privacy:": "| Доступ:",
    "View Entry": "Открыть запись",
    "Category not found": "Категория не найдена",
    "Top Blog Entries": "Лучшие записи",
    "Blog Entries": "Записи в блогах",
    "Recent Blog Entries": "Свежие записи",
    "Choose a Forum": "Выберите форум",
    "This blog category does not exist.": "Такой категории блогов нет.",
    "This forum does not exist.": "Такого форума нет.",
    "Sign in to see your blog subscriptions.": "Войдите, чтобы увидеть подписки на блоги.",
    "Closed Topics": "Закрытые темы",
    "No blog entries found.": "Записи не найдены.",
    "No forum topics posted... (yet)": "Тем на форуме пока нет...",
    "Post the first Topic!": "Создайте первую тему!",
    "Closed ·": "Закрыта ·",
    "Last post:": "Последний ответ:",
    // list meta lines: "posted <time> -- by <name> -- N Replies", "<time> - by <name> -"
    "posted": "опубликовано",
    "published": "опубликовано",
    "-- by": "-- автор:",
    "- by": "- автор:",
    "by": "автор:",
    "View Blog Entry": "Открыть запись",
    "View Bulletin": "Открыть бюллетень",
    "[unblock]": "[разблокировать]",
    "Bulletin Board": "Доска бюллетеней",
    "Sign in to view these bulletins.": "Войдите, чтобы увидеть эти бюллетени.",
    "No bulletins from friends yet.": "От друзей бюллетеней пока нет.",
    "No bulletins found.": "Бюллетени не найдены.",
    "Loading blog theme": "Загрузка темы блога",
    "View Category": "Открыть категорию",
    "View Bulletins": "Смотреть бюллетени",
    "Published by": "Опубликовал(а)",
    "Posted by": "Автор",
    "Blog entry not found.": "Запись не найдена.",
    "Topic not found.": "Тема не найдена.",
    "Bulletin not found.": "Бюллетень не найден.",
    "Post not found.": "Публикация не найдена.",
    "Loading blog entry": "Загрузка записи",
    "Loading bulletin": "Загрузка бюллетеня",
    "Use default view": "Обычный вид",
    "Show blog theme": "Показать тему блога",
    "Back to Blog Entry": "Назад к записи",
    "Back to Bulletin": "Назад к бюллетеню",
    "Post Forum Reply": "Ответить в теме",
    "Reply to:": "Ответ на:",
    "Body:": "Текст:",
    "This topic is closed.": "Тема закрыта.",
    "Sign in to reply": "Войдите, чтобы ответить",
    "Replies": "Ответы",
    "Comments are disabled for this Blog Entry.": "Комментарии к этой записи отключены.",
    "Comments are disabled for this Bulletin.": "Комментарии к этому бюллетеню отключены.",
    "Create Blog Entry": "Новая запись в блоге",
    "Edit Blog Entry": "Изменить запись",
    "Publish Blog Entry": "Опубликовать запись",
    "Update Blog Entry": "Обновить запись",
    "Post New Bulletin": "Новый бюллетень",
    "Edit Bulletin": "Изменить бюллетень",
    "Post Bulletin": "Опубликовать бюллетень",
    "Edit Forum Topic": "Изменить тему",
    "Publish Forum Topic": "Опубликовать тему",
    "Subject:": "Тема:",
    "Subject": "Тема",
    "From": "От",
    "Pinned": "Закреплено",
    "Forum:": "Форум:",
    "Choose a Category": "Выберите категорию",
    "Lifespan:": "Срок жизни:",
    "1 Day": "1 день",
    "5 Days": "5 дней",
    "10 Days (default)": "10 дней (по умолчанию)",
    "Privacy:": "Доступ:",
    "Favorites Only": "Только избранные",
    "Only with Link": "Только по ссылке",
    "Public · Bulletin Board and profile": "Для всех · доска бюллетеней и профиль",
    "Only me": "Только я",
    "HTML is not allowed.": "HTML не поддерживается.",
    "Add CSS in a <style> block here or use Blog theme CSS below. The theme can style the entire entry page. JavaScript is blocked.": "Добавьте CSS в блоке <style> здесь или в поле «CSS темы блога» ниже. Тема может оформить всю страницу записи. JavaScript заблокирован.",
    "Blog theme CSS:": "CSS темы блога:",
    "Blog theme CSS": "CSS темы блога",
    "Theme guide": "Руководство по темам",
    "Shorten the body or theme CSS to the limits shown before previewing.": "Сократите текст или CSS темы до указанных лимитов, чтобы открыть предпросмотр.",
    "Blog preview": "Предпросмотр записи",
    "Preview theme": "Предпросмотр темы",
    "Images (up to 4):": "Изображения (до 4):",
    "Blog theme preview": "Предпросмотр темы блога",
    "Close preview": "Закрыть предпросмотр",

    // messenger
    "Message deleted": "Сообщение удалено",
    "Photo": "Фото",
    "Original message": "Исходное сообщение",
    "Loading messages": "Загрузка сообщений",
    "Use at most 8,000 characters and 400 lines.": "Не больше 8 000 символов и 400 строк.",
    "Message": "Сообщение",
    "The original message is unavailable.": "Исходное сообщение недоступно.",
    "Clear this conversation?": "Очистить переписку?",
    "Your messages will be deleted for everyone and the conversation will be cleared for you.": "Ваши сообщения удалятся у всех, а переписка очистится у вас.",
    "Clear for both": "Очистить у обоих",
    "Back to chats": "Назад к чатам",
    "Typing…": "Печатает…",
    "Search messages": "Поиск сообщений",
    "Search messages...": "Поиск сообщений...",
    "Close search": "Закрыть поиск",
    "Next pinned message": "Следующее закреплённое",
    "Pinned message": "Закреплённое сообщение",
    "Pinned messages": "Закреплённые сообщения",
    "Close pinned messages": "Закрыть закреплённые",
    "No pinned messages yet.": "Закреплённых сообщений пока нет.",
    "Unpin message": "Открепить сообщение",
    "Back to latest": "К последним",
    "No messages found": "Сообщения не найдены",
    "Welcome to the chat!": "Добро пожаловать в чат!",
    "Please follow the rules and be respectful to others.": "Соблюдайте правила и уважайте собеседников.",
    "Edit message": "Изменить сообщение",
    "Message actions": "Действия с сообщением",
    "Reply to message": "Ответить на сообщение",
    "Pin message": "Закрепить сообщение",
    "Read": "Прочитано",
    "Sent": "Отправлено",
    "Delete this message for you?": "Удалить сообщение у вас?",
    "Delete for me": "Удалить у меня",
    "Delete this message for everyone?": "Удалить сообщение у всех?",
    "Delete for everyone": "Удалить у всех",
    "This member has restricted new messages.": "Этот пользователь ограничил новые сообщения.",
    "Cancel reply": "Отменить ответ",
    "Attach media": "Прикрепить файл",
    "Type your message...": "Введите сообщение...",
    "Sending message": "Отправка сообщения",
    "Retry Send": "Отправить снова",
    "Edit draft": "Изменить черновик",
    "Visit Profile": "Открыть профиль",
    "Unpin chat": "Открепить чат",
    "Pin chat": "Закрепить чат",
    "Unmute notifications": "Включить уведомления",
    "Mute notifications": "Отключить уведомления",
    "Clear this chat for you?": "Очистить чат у вас?",
    "Clear for me": "Очистить у меня",
    "Block this member?": "Заблокировать пользователя?",
    "They will no longer be able to message you.": "Этот человек больше не сможет вам писать.",
    "Block member": "Заблокировать",
    "Report User": "Пожаловаться",
    "Pinned chat": "Закреплённый чат",
    "status not set": "статус не указан",
    "start a chat": "начать чат",
    "Back to SpaceTen": "Назад в SpaceTen",
    "Conversations": "Чаты",
    "Start new chat": "Новый чат",
    "All Chats": "Все чаты",
    "No chats yet. Use the + button to start one.": "Чатов пока нет. Нажмите +, чтобы начать.",
    "No favorite users yet. Add users to Favorites from their profile.": "Избранных пока нет. Добавляйте людей в избранное из их профиля.",
    "ⓘ No chat selected": "ⓘ Чат не выбран",
    "Please select a chat or": "Выберите чат или",
    "start a new one": "начните новый",
    "Start New Chat": "Новый чат",
    "Select a user to start a Messenger chat.": "Выберите пользователя, чтобы начать чат.",
    "Back to Messenger »": "Назад к сообщениям »",
    "No users available.": "Нет доступных пользователей.",

    // account settings
    "SpaceTen for Android": "SpaceTen для Android",
    "API client": "API-клиент",
    "Unknown session": "Неизвестный сеанс",
    "Account": "Аккаунт",
    "Basic Details": "Основное",
    "Security": "Безопасность",
    "Security & Password": "Безопасность и пароль",
    "QR Login": "Вход по QR",
    "Sessions": "Сеансы",
    "Active Sessions": "Активные сеансы",
    "More Options": "Другие настройки",
    "Signed-in devices": "Устройства со входом",
    "Session": "Сеанс",
    "Device": "Устройство",
    "Started": "Начат",
    "Action": "Действие",
    "This session": "Этот сеанс",
    "Unknown Device": "Неизвестное устройство",
    "Sign Out": "Выйти",
    "No active sessions found.": "Активных сеансов нет.",
    "Sign out this session?": "Завершить этот сеанс?",
    "Sign out session": "Завершить сеанс",
    "Account settings sections": "Разделы настроек",
    "We sent a code to your new email address.": "Мы отправили код на новый адрес почты.",
    "We sent a code to your current email address.": "Мы отправили код на текущий адрес почты.",
    "It expires in 10 minutes.": "Код действует 10 минут.",
    "Confirm change": "Подтвердить изменение",
    "Account ID:": "ID аккаунта:",
    "Email Address:": "Почта:",
    "Email verified by registration policy. Confirm your mailbox to enable password recovery.": "Почта принята при регистрации. Подтвердите ящик, чтобы включить восстановление пароля.",
    "Email verified.": "Почта подтверждена.",
    "Verify your current email address to enable password recovery.": "Подтвердите текущую почту, чтобы включить восстановление пароля.",
    "Username:": "Имя пользователя:",
    "If you set a Username, you will get a custom URL for your Profile. Example:": "Если задать имя пользователя, у профиля появится свой адрес. Пример:",
    "Attention:": "Внимание:",
    "If you change your Username, your previous Profile URL will stop working.": "Если сменить имя пользователя, старый адрес профиля перестанет работать.",
    "Online Status:": "Статус «в сети»:",
    "Show Online Status on your Profile": "Показывать статус «в сети» в профиле",
    "If this is disabled, your online status will be hidden.": "Если выключить, ваш статус «в сети» будет скрыт.",
    "Who can start an IM conversation with you:": "Кто может начать с вами переписку:",
    "Who can view your Profile:": "Кто может смотреть ваш профиль:",
    "Who can leave comments on your Profile:": "Кто может комментировать ваш профиль:",
    "Everyone (Public)": "Все (публично)",
    "Everyone": "Все",
    "Your Friends": "Ваши друзья",
    "No One": "Никто",
    "If your Profile is set to": "Если для профиля выбрано",
    ", only Friends can view its content.": ", его содержимое видят только друзья.",
    "To change your password, fill in the fields below.": "Чтобы сменить пароль, заполните поля ниже.",
    "New Password:": "Новый пароль:",
    "Current Password:": "Текущий пароль:",
    "Authenticator or backup code:": "Код аутентификатора или резервный код:",
    "One-use QR login code": "Одноразовый QR-код для входа",
    "Sign in on another device": "Вход на другом устройстве",
    "Refresh QR": "Обновить QR",
    "Generate QR Code": "Создать QR-код",
    "Send confirmation code": "Отправить код подтверждения",
    "Verify current email": "Подтвердить текущую почту",
    "Request a Relationship Role": "Запросить связь",
    "Custom role": "Своя роль",
    "Role:": "Роль:",
    "Partner": "Партнёр",
    "Close bond": "Близкий человек",
    "Rival": "Соперник",
    "Mentor": "Наставник",
    "Creator/Supporter": "Автор/поддержка",
    "Collaborator": "Соавтор",
    "Custom role, if selected:": "Своя роль (если выбрана):",

    // profile
    "Profile preview": "Предпросмотр профиля",
    "Music": "Музыка",
    "Movies": "Фильмы",
    "Television": "Телевидение",
    "Books": "Книги",
    "Heroes": "Герои",
    "No links added.": "Ссылок нет.",
    "Edit links": "Изменить ссылки",
    "First 100 Users": "Первые 100 пользователей",
    "Status:": "Статус:",
    "Edit photo": "Изменить фото",
    "Edit status": "Изменить статус",
    "Edit name": "Изменить имя",
    "Mood:": "Настроение:",
    "SpaceTen URL:": "Адрес в SpaceTen:",
    "Spaceten URL:": "Адрес в Spaceten:",
    "Edit Your Profile": "Редактировать профиль",
    "view more": "ещё",
    "About me:": "О себе:",
    "Who I'd like to meet:": "С кем хочу познакомиться:",
    "edit name": "изменить имя",
    "edit photo": "изменить фото",
    "You:": "Вы:",
    "Identity:": "Кто я:",
    "No confirmed relationship roles.": "Подтверждённых связей нет.",
    "manage": "управлять",
    "Could not load your profile.": "Не удалось загрузить профиль.",
    "Profile link copied.": "Ссылка на профиль скопирована.",
    "Copy the address from the Spaceten URL box.": "Скопируйте адрес из поля «Адрес в Spaceten».",
    "Remove Friend": "Удалить из друзей",
    "Accept Request": "Принять заявку",
    "Add to Friends": "Добавить в друзья",
    "Remove this friend?": "Удалить из друзей?",
    "Remove friend": "Удалить из друзей",
    "Send Message": "Написать",
    "Instant Message": "Личное сообщение",
    "Forward to Friend": "Переслать другу",
    "Add Relationship Role": "Добавить связь",
    "Contacting": "Связаться с",
    "Show profile theme": "Показать оформление профиля",
    "Allowed HTML Tags": "Разрешённые HTML-теги",
    "You may use these tags in profile text blocks. Inline CSS is allowed; JavaScript is not:": "Эти теги можно использовать в текстовых блоках профиля. Встроенный CSS разрешён, JavaScript — нет:",
    "HTML/CSS example": "Пример HTML/CSS",
    "Important:": "Важно:",
    "Please follow the": "Соблюдайте",
    "Spaceten Rules": "правила Spaceten",
    ". Find layouts on the": ". Лейауты можно найти на странице",
    "Spaceten Layouts Platform": "лейаутов Spaceten",
    "Press Ctrl + Enter to save.": "Нажмите Ctrl + Enter, чтобы сохранить.",
    "You can press CTRL+ENTER to save.": "Для сохранения можно нажать CTRL+ENTER.",
    "Press": "Нажмите",
    "to save.": "для сохранения.",
    "You can press": "Можно нажать",
    "Remove this theme image?": "Удалить это изображение темы?",
    "It will stop appearing wherever your profile uses it.": "Оно пропадёт везде, где профиль его использует.",
    "Theme images": "Изображения темы",
    "These images follow your profile’s visibility. Copy a path to use it in CSS or HTML.": "Эти изображения видны так же, как ваш профиль. Скопируйте путь, чтобы использовать его в CSS или HTML.",
    "Upload image": "Загрузить изображение",
    "Image path": "Путь к изображению",
    "The layout code exceeds the character or line limit. Shorten it before inserting.": "Код лейаута превышает лимит символов или строк. Сократите его перед вставкой.",
    "All fields are optional and can be left empty if you want.": "Все поля необязательны, их можно оставить пустыми.",
    "Add layout to draft": "Добавить лейаут в черновик",
    "Profile saved.": "Профиль сохранён.",
    "View your profile": "Открыть профиль",
    "Optional free-text identity field. Leave it empty if you do not want it on your profile.": "Необязательное поле «Кто я» в свободной форме. Оставьте пустым, если не хотите показывать его в профиле.",
    "HTML/CSS Code": "HTML/CSS-код",
    "Blurbs:": "О себе:",
    "About me": "О себе",
    "Who I'd like to meet": "С кем хочу познакомиться",
    "Interests:": "Интересы:",
    "Edit Your Status": "Изменить статус",
    "Upload a Profile-Photo": "Загрузить фото профиля",
    "Enter a separate label and a valid URL for your link.": "Укажите отдельное название и корректный адрес ссылки.",
    "Choose a profile photo.": "Выберите фото профиля.",
    "Choose a profile photo": "Выберите фото профиля",
    "Status": "Статус",
    "What are you doing right now?": "Чем вы сейчас заняты?",
    "Mood": "Настроение",
    "How are you feeling right now?": "Как вы себя чувствуете?",
    "You": "Вы",
    "A few short words about yourself.": "Пара слов о себе.",
    "your age or country": "возраст или страна",
    "Examples:": "Примеры:",
    "Allowed file types: PNG, JPG, WEBP, GIF": "Допустимые форматы: PNG, JPG, WEBP, GIF",
    "Please adhere to the": "Соблюдайте",
    "Please select your new Profile-Photo and press \"Upload Photo\". Your existing Photo will be replaced.": "Выберите новое фото профиля и нажмите «Загрузить фото». Текущее фото будет заменено.",
    "Square Photos work best.": "Лучше всего подходят квадратные фото.",
    "Uploading…": "Загрузка…",
    "Upload Photo": "Загрузить фото",
    "If you want to remove your existing photo without uploading a new one, click on the following button instead:": "Чтобы удалить текущее фото без загрузки нового, нажмите кнопку ниже:",
    "Remove your profile photo?": "Удалить фото профиля?",
    "Remove photo": "Удалить фото",
    "Profile photo removed.": "Фото профиля удалено.",
    "Remove Profile-Photo": "Удалить фото профиля",
    "Here you can set your Links to other platforms.": "Здесь можно указать ссылки на другие площадки.",
    "Note:": "Примечание:",
    "Use": "Используйте",
    "or": "или",
    "links.": "ссылки.",
    "Back to Profile": "Назад в профиль",
    "All fields are optional. For fields with a fixed prefix, enter only your username / path after it.": "Все поля необязательны. Где есть готовое начало адреса, введите только имя пользователя или путь после него.",
    "Profile URL": "Адрес профиля",
    "Custom link label": "Название своей ссылки",
    "Custom link URL": "Адрес своей ссылки",

    // qr login
    "Enter a QR login code for this site.": "Введите QR-код входа для этого сайта.",
    "Code detected. Select Log In to continue.": "Код распознан. Нажмите «Войти».",
    "Camera is ready. Point it at the QR code.": "Камера готова. Наведите её на QR-код.",
    "No camera was found on this device.": "На этом устройстве нет камеры.",
    "No camera access. Allow Camera for this site and try again.": "Нет доступа к камере. Разрешите камеру для сайта и попробуйте снова.",
    "This browser cannot scan QR codes from camera. Try Chrome or Edge, or enter the code below.": "Этот браузер не умеет сканировать QR-коды. Попробуйте Chrome или Edge либо введите код ниже.",
    "Requesting camera access...": "Запрос доступа к камере...",
    "Point your camera at the QR code from Account Settings.": "Наведите камеру на QR-код из настроек аккаунта.",
    "Allow camera": "Разрешить камеру",
    "Enter a QR login code": "Введите QR-код входа",
    "QR login code": "QR-код входа",

    // reporting
    "Community rules": "Правила сообщества",
    "Illegal content": "Незаконный контент",
    "Copyright": "Авторские права",
    "Child safety": "Безопасность детей",
    "Privacy or personal data": "Конфиденциальность и личные данные",
    "Appeal a decision": "Обжаловать решение",
    "Account or site help": "Помощь с аккаунтом или сайтом",
    "Awaiting review": "Ожидает проверки",
    "Closed after review": "Закрыто после проверки",
    "Closed without action": "Закрыто без мер",
    "Profile photo": "Фото профиля",
    "Blog post": "Запись в блоге",
    "Comment": "Комментарий",
    "Forum topic": "Тема на форуме",
    "Layout": "Лейаут",
    "Linked page": "Страница по ссылке",
    "Report or support case": "Жалоба или обращение",
    "Report Abuse or Request Help": "Пожаловаться или попросить помощи",
    "Use this form to report content, request help with your data or ask for a moderation decision to be reviewed. You can submit a report without an account.": "Через эту форму можно пожаловаться на контент, попросить помощи с данными или пересмотра решения модерации. Аккаунт не нужен.",
    "For an immediate threat, contact local emergency services. For child safety reports, include the location of the content without downloading or attaching it.": "При непосредственной угрозе обращайтесь в экстренные службы. В жалобах о безопасности детей укажите, где находится контент, не скачивая и не прикладывая его.",
    "Report privacy": "Конфиденциальность жалоб",
    "Report received": "Жалоба получена",
    "Keep this case code private. You can use it to check the status or ask us to review the decision.": "Не показывайте этот код обращения другим. По нему можно узнать статус или попросить пересмотреть решение.",
    "Copy case code": "Скопировать код обращения",
    "What are you reporting?": "На что вы жалуетесь?",
    "Reported item": "Объект жалобы",
    "Link to the content": "Ссылка на контент",
    "Original case code": "Исходный код обращения",
    "Full name": "Полное имя",
    "Contact email": "Почта для связи",
    "Contact email (optional)": "Почта для связи (необязательно)",
    "Country whose law you believe applies (optional)": "Страна, чьё право, по-вашему, применимо (необязательно)",
    "Identify the original work, explain who owns it and state that you are the rights holder or authorized to act for them.": "Укажите исходное произведение, кому оно принадлежит, и подтвердите, что вы правообладатель или действуете от его имени.",
    "Reason and relevant details": "Причина и подробности",
    "I believe in good faith that the report is accurate and complete.": "Добросовестно подтверждаю, что жалоба точна и полна.",
    "Submitting…": "Отправка…",
    "Submit report": "Отправить жалобу",
    "Check a case": "Проверить обращение",
    "Case code": "Код обращения",
    "Check status": "Узнать статус",

    // static / help
    "Coming Soon": "Скоро",
    "This page is under construction.": "Страница в разработке.",
    "News & Updates": "Новости и обновления",
    "No news yet.": "Новостей пока нет.",
    "Spaceten Brand Resources": "Материалы бренда Spaceten",
    "Error 503 — Service Unavailable": "Ошибка 503 — сервис недоступен",
    "No server is available to handle this request.": "Нет доступного сервера для обработки запроса.",
    "What to do:": "Что делать:",
    "Wait a few minutes and try to reload this page": "Подождите несколько минут и обновите страницу",
    "Reload Page": "Обновить страницу",
    "Send Us an Email": "Написать нам",
    "SpaceTen is an independent social network where your profile can be your own personal page. Add HTML and CSS, publish a blog, and connect through friends, bulletins, forums or messages.": "SpaceTen — независимая социальная сеть, где профиль — ваша личная страница. Добавляйте HTML и CSS, ведите блог, общайтесь через друзей, бюллетени, форумы и сообщения.",
    "Make your profile your own": "Сделайте профиль своим",
    "Learn how profile and blog themes work »": "Как работают темы профиля и блога »",
    "Using SpaceTen": "Как пользоваться SpaceTen",
    "Browse people": "Смотреть людей",
    "Get help": "Получить помощь",
    "Help Articles": "Статьи справки",
    "Account access": "Доступ к аккаунту",
    "Profile and blog themes": "Темы профиля и блога",
    "Privacy controls": "Настройки приватности",
    "Reporting and appeals": "Жалобы и обжалование",
    "Account access and security": "Доступ к аккаунту и безопасность",
    "Verify your email when you sign up. If a code is missing, check spam and confirm you entered the right address. Email codes expire after 10 minutes.": "Подтвердите почту при регистрации. Если код не пришёл, проверьте «Спам» и правильность адреса. Коды из писем действуют 10 минут.",
    "Settings → Security": "Настройки → Безопасность",
    "Settings → Sessions": "Настройки → Сеансы",
    "Get account help": "Помощь с аккаунтом",
    "Style your profile or blog": "Оформление профиля или блога",
    "Edit Profile → HTML/CSS Code": "Редактировать профиль → HTML/CSS-код",
    "Control who can see or contact you": "Кто может видеть вас и писать вам",
    "Privacy settings": "Настройки приватности",
    "Reports, copyright and appeals": "Жалобы, авторские права и обжалование",
    "copyright option": "пункт об авторских правах",
    "child-safety option": "пункт о безопасности детей",
    "Protect other people": "Берегите других",
    "Child Safety": "Безопасность детей",
    "Post responsibly": "Публикуйте ответственно",
    "Report a violation": "Сообщить о нарушении",
    "Your account": "Ваш аккаунт",
    "Community Rules": "Правила сообщества",
    "Your content": "Ваш контент",
    "Moderation and external services": "Модерация и внешние сервисы",
    "Contact": "Контакты",
    "Contact the operator through the support form": "Свяжитесь с оператором через форму поддержки",
    "Who operates SpaceTen": "Кто управляет SpaceTen",
    "Contact us about personal data": "Вопрос о личных данных",
    "What we handle and why": "Какие данные мы обрабатываем и зачем",
    "Recipients, storage and retention": "Получатели, хранение и сроки",
    "Your choices and requests": "Ваш выбор и запросы",
    "submit a privacy request": "отправьте запрос о данных",
    "Child sexual abuse and exploitation": "Сексуальное насилие над детьми и эксплуатация",
    "Report a child-safety concern": "Сообщить об угрозе детям",
    "Urgent help": "Срочная помощь",
    "About SpaceTen": "О SpaceTen",
    "SpaceTen Help": "Справка SpaceTen",
    "Support links": "Ссылки поддержки",
    "Help Center": "Справочный центр",
    "Release metadata unavailable": "Данные о версии недоступны",
    "Invalid Android version": "Неверная версия Android",
    "SpaceTen Mobile": "SpaceTen для телефона",
    "The retro social network for your phone.": "Ретро-соцсеть в вашем телефоне.",
    "Make your profile your own, discover new people, and keep up with friends in private chats.": "Оформляйте профиль, находите новых людей и общайтесь с друзьями в личных чатах.",
    "Download for Android": "Скачать для Android",
    "The Android download is currently unavailable.": "Загрузка для Android сейчас недоступна.",
    "Checking for the latest Android release…": "Проверяем последнюю версию для Android…",
    "Object not found!": "Объект не найден!",
    "The requested URL was not found on this server. If you entered the URL manually please check your spelling and try again.": "Запрошенный адрес не найден на сервере. Если вы вводили адрес вручную, проверьте его и попробуйте снова.",
    "If you think this is a server error, please contact the webmaster.": "Если вы считаете, что это ошибка сервера, напишите администратору.",
    "Error 404": "Ошибка 404"
  };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // short generic words: only translated next to another known ui string in the same block
  const FRAG = new Set(["or", "of", "by", "Use", "Press", "Open", "public", "friends", "private", "comments"]);

  // word that needs another case right after a given fragment
  const AFTER = { "Privacy Notice": [", have read the", "Политику конфиденциальности"] };

  // "<name>'s X" split into [name, "'s X"] text nodes, or concatenated into one node
  const POSS = {
    "'s Friend Space": "Друзья {n}",
    "'s Friends Comments": "Комментарии к профилю {n}",
    "'s Friends": "Друзья {n}",
    "'s Interests": "Интересы {n}",
    "'s Links": "Ссылки {n}",
    "'s Blurbs": "{n} о себе",
    "'s Latest Blog Entries [": "Последние записи в блоге {n} [",
    "'s Latest Blog Entries": "Последние записи в блоге {n}",
    "'s Profile": "профиль {n}",
    "'s Bulletins": "Бюллетени {n}",
    "'s Blog": "Блог {n}",
    "'s Relationships": "Связи {n}"
  };

  // a function, so a "$$" or "$&" in somebody's name stays what it is
  const poss = (k, n) => POSS[k].replace("{n}", () => n);

  // "<number>" + " Noun" split into separate text nodes
  const COUNTS = {
    "Replies": ["ответ", "ответа", "ответов"],
    "Comments": ["комментарий", "комментария", "комментариев"],
    "Topics": ["тема", "темы", "тем"],
    "replies": ["ответ", "ответа", "ответов"],
    "comments": ["комментарий", "комментария", "комментариев"]
  };

  // inside profile links only these may be touched (rest is a user name)
  const LINK_OK = new Set([
    "Back to", "Forward to Friend", "View Your Profile", "View your profile", "View Profile", "Visit Profile",
    "View Full Profile", "Back to Profile", "[view all]", "view more", "[view more]",
    "View all", "Comments", "Profile", "Edit Profile", "Edit Your Profile", "Add Comment"
  ].concat(Object.keys(POSS)));

  const num = (s) => parseInt(String(s).replace(/[^\d]/g, ""), 10) || 0;
  const pl = (n, a, b, c) => {
    n = Math.abs(typeof n === "number" ? n : num(n));
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return a;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return b;
    return c;
  };
  const UNITS = {
    year: ["год", "года", "лет"],
    month: ["месяц", "месяца", "месяцев"],
    week: ["неделю", "недели", "недель"],
    day: ["день", "дня", "дней"],
    hour: ["час", "часа", "часов"],
    minute: ["минуту", "минуты", "минут"]
  };
  const unit = (n, u) => n + " " + pl(n, ...UNITS[u]);
  const REACT = { Love: "Люблю", Laugh: "Смешно", Surprised: "Удивительно", Sad: "Грустно", Fire: "Огонь", Dislike: "Не нравится", Hundred: "Сто из ста", Like: "Нравится" };
  const possRe = new RegExp("^(.+?)(" + Object.keys(POSS).sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")$");
  const N = "([\\d.,\\u00a0\\u202f ]+)"; // formatted number

  // composed strings. free = captures arbitrary (user) text: not used in attributes,
  // nor inside links unless link: true
  const P = [
    { re: /^(\d+) (year|month|week|day|hour|minute)s? ago$/, to: (m) => unit(+m[1], m[2]) + " назад" },
    { re: /^Expires in (\d+) (hour|day)s?$/, to: (m) => "Истекает через " + unit(+m[1], m[2]) },
    { re: /^View all ([\d.,]+) replies$/, to: (m) => "Показать все ответы (" + m[1] + ")" },
    { re: new RegExp("^Displaying " + N + " of " + N + " comments$"), to: (m) => "Показано " + m[1].trim() + " из " + m[2].trim() + " " + pl(m[2], "комментария", "комментариев", "комментариев") },
    { re: new RegExp("^You have " + N + " pending friend requests\\.$"), to: (m) => "Входящих заявок в друзья: " + m[1].trim() + "." },
    { re: new RegExp("^" + N + " Open Friend Requests$"), to: (m) => "Открытых заявок в друзья: " + m[1].trim() },
    { re: /^New Friend Requests \((.+)\)$/, to: (m) => "Новые заявки в друзья (" + m[1] + ")" },
    { re: /^Friends \((\d+)\)$/, to: (m) => "Друзья (" + m[1] + ")" },
    { re: /^Page (\d+)$/, to: (m) => "Страница " + m[1] },
    { re: new RegExp("^" + N + " (Replies|Comments|Topics)$"), to: (m) => m[1].trim() + " " + pl(m[1], ...COUNTS[m[2]]) },
    { re: new RegExp("^" + N + " subscribers?$"), to: (m) => m[1].trim() + " " + pl(m[1], "подписчик", "подписчика", "подписчиков") },
    { re: new RegExp("^" + N + " from them$"), to: (m) => "от собеседника: " + m[1].trim() },
    { re: /^(\d+) unread$/, to: (m) => "непрочитанных: " + m[1] },
    { re: /^(\d+) selected images$/, to: (m) => "Выбрано изображений: " + m[1] },
    { re: /^Only (\d+) more image\(s\) can be added\.$/, to: (m) => "Можно добавить ещё изображений: " + m[1] + "." },
    { re: /^(\d+) \/ (\d+) characters(?: · (\d+) \/ (\d+) lines)?$/, to: (m) => m[1] + " / " + m[2] + " символов" + (m[3] ? " · " + m[3] + " / " + m[4] + " строк" : "") },
    { re: /^Use at most (\d+) lines\.$/, to: (m) => "Не больше " + m[1] + " строк." },
    { re: /^Unable to complete this request \((.+)\)\.?$/, to: (m) => "Не удалось выполнить запрос (" + m[1] + ")." },
    { re: /^Remove image (\d+)$/, to: (m) => "Удалить изображение " + m[1] },
    { re: /^Version (.+) · Android 8\.0 or later · APK$/, to: (m) => "Версия " + m[1] + " · Android 8.0 и новее · APK" },
    { re: /^(Love|Laugh|Surprised|Sad|Fire|Dislike|Hundred|Like), (\d+) reactions?$/, to: (m) => REACT[m[1]] + ", реакций: " + m[2] },
    { re: /^Open (.+) on the login page and scan this code\. It can sign someone in to your account for (\d+) seconds\.$/, to: (m) => "Откройте «" + (own(D, m[1]) ? D[m[1]] : m[1]) + "» на странице входа и отсканируйте этот код. По нему можно войти в ваш аккаунт в течение " + unitSec(+m[2]) + "." },
    { re: /^Press Ctrl \+ Enter to save\.$/, to: () => "Нажмите Ctrl + Enter, чтобы сохранить." },
    // free text captures
    { free: true, re: /^(.+) has ([\d.,   ]+) friends\.$/, to: (m) => "У " + m[1] + " " + m[2].trim() + " " + pl(m[2], "друг", "друга", "друзей") + "." },
    { free: true, re: /^Search Results (?:for "(.*)" )?\((\d+)\)$/, to: (m) => "Результаты поиска" + (m[1] !== undefined ? " «" + m[1] + "»" : "") + " (" + m[2] + ")" },
    { free: true, link: true, re: /^Back to (.+)'s Profile$/, to: (m) => "Назад в профиль " + m[1] },
    { free: true, re: possRe, to: (m) => poss(m[2], m[1]) },
    { free: true, re: /^Hello, (.+)!$/, to: (m) => "Привет, " + m[1] + "!" },
    { free: true, re: /^Contacting (.+)$/, to: (m) => "Связаться с " + m[1] },
    { free: true, re: /^Reply to (.+)$/, to: (m) => "Ответ для " + m[1] },
    { free: true, re: /^Block (.+)\?$/, to: (m) => "Заблокировать " + m[1] + "?" },
    { free: true, re: /^Reason: (.+)$/, to: (m) => "Причина: " + m[1] },
    { free: true, re: /^Comments for Layout: (.+)$/, to: (m) => "Комментарии к лейауту: " + m[1] },
    { free: true, re: /^Comments for Blog: (.+)$/, to: (m) => "Комментарии к записи: " + m[1] },
    { free: true, re: /^Comments for Bulletin: (.+)$/, to: (m) => "Комментарии к бюллетеню: " + m[1] },
    { free: true, re: /^Blogs in "(.+)"$/, to: (m) => "Блоги в категории «" + m[1] + "»" },
    { free: true, re: /^Category: (.+) \| Privacy: (public|friends|private|favorites|link)$/, to: (m) => "Категория: " + (m[1] === "General" ? "Общее" : m[1]) + " | Доступ: " + (VIS[m[2]] || m[2]) },
    { free: true, re: /^Send a role request to (.+)\. It will only appear after they confirm it\.$/, to: (m) => "Отправить запрос роли для " + m[1] + ". Роль появится только после подтверждения." },
    { free: true, re: /^Enter the code sent to (.+)\. It expires in 10 minutes\.$/, to: (m) => "Введите код, отправленный на " + m[1] + ". Код действует 10 минут." },
    { free: true, re: /^We’ll send a confirmation code to (.+)\.$/, to: (m) => "Мы отправим код подтверждения на " + m[1] + "." },
    { free: true, re: /^If your Gmail address can be registered, a code will arrive at (.+)\. It expires in 10 minutes\.$/, to: (m) => "Если этот адрес Gmail можно зарегистрировать, код придёт на " + m[1] + ". Код действует 10 минут." },
    { free: true, re: /^Enter a valid URL for (.+)\.$/, to: (m) => "Введите корректный адрес для " + m[1] + "." },
    { free: true, re: /^Enter your (.+) account or its public URL\.$/, to: (m) => "Укажите аккаунт " + m[1] + " или его публичный адрес." },
    { free: true, re: /^QR code for the (.+) donation address on (.+)$/, to: (m) => "QR-код адреса для пожертвований " + m[1] + " в сети " + m[2] }
  ];
  const VIS = { public: "для всех", friends: "друзья", private: "приватный", favorites: "избранные", link: "по ссылке" };
  function unitSec(n) { return n + " " + pl(n, "секунды", "секунд", "секунд"); }

  // Common words like "Games" here belong to the directory, not to someone's profile.
  const MARKET = {
    "Categories": "Категории", "All apps": "Все приложения", "Games": "Игры", "Social": "Общение",
    "Creative": "Творчество", "Utilities": "Утилиты", "Other": "Другое",
    "Search apps and games": "Найти игру или приложение", "Search results": "Результаты поиска",
    "Latest releases": "Новинки", "No matching apps": "Ничего не нашлось",
    "No apps in this category yet": "В этом разделе пока пусто", "Clear filters": "Сбросить фильтры",
    "Loading apps and games": "Загружаем игры и приложения", "Loading app details": "Загружаем приложение",
    "View game »": "К игре »", "View app »": "К приложению »", "Launch": "Запустить",
    "Developer Console »": "Консоль разработчика »", "Application review queue »": "Проверка приложений »",
    "Support only": "Только для поддержавших", "Support badge required": "Нужен значок поддержки",
    "Sign in to launch": "Войти для запуска", "Please wait…": "Подождите…",
    "Screenshots": "Скриншоты", "Full size »": "Во весь экран »", "‹ Previous": "‹ Назад", "Next ›": "Дальше ›",
    "About this game": "Об игре", "About this app": "О приложении", "Game details": "Сведения об игре",
    "App details": "Сведения о приложении", "Version": "Версия", "Updated": "Обновлено", "Access": "Доступ",
    "SpaceTen members": "Все с аккаунтом", "SpaceTen access": "Доступ к аккаунту", "Disconnect app": "Отключить приложение",
    "SpaceTen profile": "Профиль SpaceTen", "Friends list": "Список друзей", "App settings": "Настройки приложения",
    "Game data": "Данные игры", "Achievements": "Достижения",
  };

  function lookup(core, ctx, el) {
    if (own(MARKET, core) && el?.closest(".st-market")) return MARKET[core];
    if (own(D, core)) return D[core];
    if (core.length > 400) return null; // no pattern is that long, skip the regex run
    for (const p of P) {
      if (p.free && (ctx.attr || (ctx.link && !p.link))) continue;
      const m = p.re.exec(core);
      if (m) return p.to(m);
    }
    return null;
  }

  // user content zones: text inside is never touched
  const SKIP_LIST = [
    "textarea", "input", "[contenteditable]:not([contenteditable=\"false\"])",
    ".st-body", ".blog-entry-text", ".bubble-text", ".blurb-content", ".st-layout-text",
    ".pinned-item-text", ".own-status-text", ".data-col", ".st-profile-name",
    ".chat-display-name", ".chat-name", ".chat-header-name", ".reply-preview",
    ".chat-pin-preview", ".user-name",
    ".st-market-card-title h3", ".st-market-summary", ".st-market-title h1", ".st-market-about p",
    ".st-market-dialog-bar strong", ".st-market-consent strong", ".st-market-consent header p",
    // post titles and layout tags (a topic called "Music" must stay "Music")
    ".blog-entry-title", ".blog-title", ".topic-title", ".bulletin-subject", ".layout-card h3",
    ".layout-tag", ".favorite-layout-info b", ".st-layout-import b", "code", "pre", "script", "style", "noscript",
    // our own pages and chat speak your language already
    "#rf", "#stx", ".rf-line-back", "[translate=\"no\"]"
  ];
  const SKIP = SKIP_LIST.join(",");
  // zones with nothing to do inside (inputs need attrs, blog text has "continue reading" links)
  const SKIP_HARD = SKIP_LIST.filter((s) => s !== "textarea" && s !== "input" && s !== ".blog-entry-text").join(",");
  const PLINK = "a[href^=\"/profile/\"]";
  const INLINE = new Set(["B", "STRONG", "SPAN", "EM", "I", "SMALL", "U", "KBD"]);
  const ATTRS = ["placeholder", "title", "aria-label"];

  const TS = new WeakMap(); // text node -> { o: original, a: applied, e: element it was translated with as a whole }
  const whole = new WeakMap(); // that element -> its text nodes
  const AS = new WeakMap(); // element -> { attr: { o, a } }
  const touchedT = new Set();
  const touchedE = new Set();
  const roots = new Set();

  // translated together with the element around it: the sentence sits in the first text, the rest are empty
  const held = (t) => { const r = TS.get(t); return r && r.e && t.data === r.a ? r.e : null; };
  const origOf = (t) => { const r = TS.get(t); return r && t.data === r.a ? r.o : t.data; };

  function put(t, o, val, e) {
    TS.set(t, { o, a: val, e: e || null });
    touchedT.add(t);
    if (t.data !== val) t.data = val;
  }

  function splitWs(s) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    return [m[1], m[2].replace(/\s+/g, " "), m[3]];
  }

  // 0 normal, 1 skip, 2 inside profile link, 3 link inside blog preview text, 4 attrs only
  function modeOf(el) {
    const s = el.closest(SKIP);
    if (s) {
      if (s === el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT")) {
        const up = el.parentElement;
        return up && up.closest(SKIP) ? 1 : 4;
      }
      if (el.tagName === "A" && s !== el && s.classList.contains("blog-entry-text")) return 3;
      return 1;
    }
    // closest() stops at a shadow root, so a root hosted inside a skip zone is skipped too
    const rt = el.getRootNode();
    if (rt.nodeType === 11 && rt.host && modeOf(rt.host) === 1) return 1;
    return el.closest(PLINK) ? 2 : 0;
  }

  // a short generic word counts as ui only if its block holds another known ui string
  function fragOk(t) {
    let b = t.parentElement;
    if (!b) return false;
    if (b.tagName === "OPTION") return true;
    while (INLINE.has(b.tagName) && b.parentElement) b = b.parentElement;
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    let x, k = 0;
    while ((x = w.nextNode()) && ++k <= 40) {
      if (x === t) continue;
      const c = origOf(x).replace(/\s+/g, " ").trim();
      if (c && !FRAG.has(c) && own(D, c)) return true;
    }
    return false;
  }

  function doAttr(el, name) {
    const v = el.getAttribute(name);
    let rec = AS.get(el);
    const r = rec && rec[name];
    if (r && v === r.a) { touchedE.add(el); return; }
    if (r) delete rec[name];
    if (!v || !/[A-Za-z]/.test(v)) return;
    const [l, core, t] = splitWs(v);
    if (FRAG.has(core)) return;
    const tr = lookup(core, { attr: true }, el);
    if (tr == null || tr === core) return;
    const val = l + tr + t;
    if (!rec) { rec = {}; AS.set(el, rec); }
    rec[name] = { o: v, a: val };
    touchedE.add(el);
    el.setAttribute(name, val);
  }

  function doAttrs(el) {
    for (const a of ATTRS) if (el.hasAttribute(a)) doAttr(el, a);
    if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type) && el.hasAttribute("value")) doAttr(el, "value");
  }

  function doText(t, mode, link) {
    const cur = t.data;
    const rec = TS.get(t);
    if (rec && cur === rec.a) { touchedT.add(t); return; } // re-track after prune
    if (rec) TS.delete(t);
    if (!/[A-Za-z]/.test(cur)) return;
    const [l, core, r] = splitWs(cur);
    if (mode === 2 && !LINK_OK.has(core)) return;
    if (mode === 3 && core !== "Continue Reading") return;
    if (FRAG.has(core) && !fragOk(t)) return;
    // The author follows the category and a separator inside this same paragraph.
    if (t.previousSibling && t.parentElement?.matches(".st-market-card-title p")) return;
    let tr = lookup(core, { link }, t.parentElement);
    if (tr == null || tr === core) return;
    if (own(AFTER, core)) {
      const a = t.parentElement && t.parentElement.tagName === "A" ? t.parentElement : t;
      const p = a.previousSibling;
      if (p && p.nodeType === 3 && origOf(p).trim() === AFTER[core][0]) tr = AFTER[core][1];
    }
    put(t, cur, l + tr + r);
  }

  // whole small inline element: "Displaying <b>3</b> of <b>9</b> comments" etc
  function elemTry(el, link) {
    const list = [];
    let n = 0;
    const walk = (e) => {
      for (const c of e.childNodes) {
        if (++n > 14) return false;
        if (c.nodeType === 3) list.push(c);
        else if (c.nodeType === 1) {
          if (!INLINE.has(c.tagName) || c.matches(SKIP) || c.shadowRoot) return false;
          if (!walk(c)) return false;
        } else if (c.nodeType !== 8) return false;
      }
      return true;
    };
    if (!walk(el) || list.length < 2) return false;
    // an element further out already has these as one sentence
    if (list.some((t) => { const e = held(t); return e && e !== el && e.contains(el); })) return false;
    const origs = list.map(origOf);
    if (origs.filter((s) => /\S/.test(s)).length < 2) return false;
    const joined = origs.join("").replace(/\s+/g, " ").trim();
    if (!joined || joined.length > 240 || !/[A-Za-z]/.test(joined)) return false;
    const tr = lookup(joined, { link }, el);
    if (tr == null || tr === joined) return false;
    const lead = /^\s*/.exec(origs[0])[0];
    const trail = /\s*$/.exec(origs[origs.length - 1])[0];
    list.forEach((t, i) => put(t, origs[i], i === 0 ? lead + tr + trail : "", el));
    whole.set(el, list);
    return true;
  }

  // the element changed and isn't one sentence anymore: give the texts back, or they'd stay empty
  function undo(el) {
    const list = whole.get(el);
    if (!list) return false;
    whole.delete(el);
    for (const t of list) {
      const r = TS.get(t);
      if (!r || r.e !== el) continue;
      if (t.data === r.a) t.data = r.o;
      TS.delete(t);
    }
    return true;
  }

  // [name, "'s Friend Space"] and [number, " Replies"]
  function pairPass(el) {
    for (const c of el.childNodes) {
      if (c.nodeType !== 3) continue;
      const p = c.previousSibling;
      if (!p || p.nodeType !== 3 || held(c) || held(p)) continue;
      const co = origOf(c);
      const [, key, trail] = splitWs(co);
      const po = origOf(p);
      if (own(POSS, key)) {
        const name = po.trim();
        if (!name) continue;
        const lead = /^\s*/.exec(po)[0];
        put(p, po, lead + poss(key, name));
        put(c, co, trail);
      } else if (own(COUNTS, key) && /^\s*[\d.,   ]+\s*$/.test(po) && /\d/.test(po)) {
        const lead = /^\s*/.exec(co)[0];
        put(c, co, lead + pl(po, ...COUNTS[key]) + trail);
      }
    }
  }

  function doEl(el) {
    const mode = modeOf(el);
    if (mode === 1) return;
    if (mode === 0 || mode === 4) doAttrs(el);
    if (mode === 4) return;
    const link = mode === 2 || !!el.closest("a");
    if (mode === 0) {
      if (elemTry(el, link)) return;
      if (undo(el)) for (const c of el.children) scanEl(c);
    }
    for (const c of el.childNodes) if (c.nodeType === 3) doText(c, mode, link);
    if (mode === 0 || mode === 2) pairPass(el);
  }

  // don't walk into user content subtrees at all (big chats, posts)
  const skipSub = (n) => n.matches(SKIP_HARD) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;

  function scanEl(el) {
    if (modeOf(el) === 1 && !el.closest(".blog-entry-text")) return;
    doEl(el);
    if (el.shadowRoot) addRoot(el.shadowRoot);
    const w = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT, skipSub);
    let n;
    while ((n = w.nextNode())) {
      doEl(n);
      if (n.shadowRoot) addRoot(n.shadowRoot);
    }
  }

  function scanRoot(root) {
    if (root.nodeType === 9) { if (root.documentElement) scanEl(root.documentElement); return; }
    for (const c of root.children) scanEl(c);
  }

  function scanAll() {
    roots.clear(); // the walk finds every open one again, so each gets scanned once
    scanRoot(document);
    obs.takeRecords(); // everything is fresh now, drop the echo of our own writes
  }

  function restoreAll() {
    for (const t of touchedT) {
      const r = TS.get(t);
      if (r && t.data === r.a) t.data = r.o;
      TS.delete(t);
    }
    touchedT.clear();
    for (const el of touchedE) {
      const rec = AS.get(el);
      if (rec) for (const k in rec) if (el.getAttribute(k) === rec[k].a) el.setAttribute(k, rec[k].o);
      AS.delete(el);
    }
    touchedE.clear();
  }

  // keep the weakmap records: a node that comes back is re-tracked by doText/doAttr
  // one text node keeps its whole old page in memory, so don't wait for thousands of them.
  // the limit follows what's really on the page, a long one isn't checked again on every change
  const limit = new Map([[touchedT, 800], [touchedE, 400], [roots, 8]]);
  function prune() {
    for (const [set, max] of limit) {
      if (set.size <= max) continue;
      for (const n of set) if (!n.isConnected) set.delete(n);
      limit.set(set, Math.max(set === roots ? 8 : 400, set.size * 2));
    }
  }

  const OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label", "value"] };

  // our own pages and chat change all the time, and there's nothing to translate there
  const ours = (n) => {
    for (;;) {
      const e = n.nodeType === 1 ? n : n.parentElement;
      if (e && e.closest("#rf, #stx")) return true;
      const rt = n.getRootNode();
      if (rt.nodeType !== 11 || !rt.host) return false;
      n = rt.host;
    }
  };

  const obs = new MutationObserver((recs) => {
    if (lang !== "ru") return;
    let last = null, skip = false;
    const deep = new Set();
    const shallow = new Set();
    const attrs = new Set();
    const up = (el) => { for (let i = 0; el && i < 3; i++, el = el.parentElement) shallow.add(el); };
    for (const r of recs) {
      if (r.target !== last) skip = ours(last = r.target);
      if (skip) continue;
      if (r.type === "childList") {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1) deep.add(n);
          else if (n.nodeType === 3) up(n.parentElement);
        }
        if (r.target.nodeType === 1) up(r.target);
      } else if (r.type === "characterData") {
        up(r.target.parentElement);
      } else if (r.type === "attributes") {
        attrs.add(r.target);
      }
    }
    // outer elements first so element-level matches win
    const depth = (e) => { let d = 0; for (; e; e = e.parentNode) d++; return d; };
    const sh = Array.from(shallow).filter((e) => e.isConnected).map((e) => [depth(e), e]);
    sh.sort((a, b) => a[0] - b[0]);
    for (const [, el] of sh) doEl(el);
    // a node added inside another added node is covered by the outer scan
    const inDeep = (el) => { for (let p = el.parentNode; p; p = p.parentNode) if (deep.has(p)) return true; return false; };
    for (const el of deep) if (el.isConnected && !inDeep(el)) scanEl(el);
    for (const el of attrs) if (el.isConnected && !deep.has(el)) { const m = modeOf(el); if (m === 0 || m === 4) doAttrs(el); }
    prune();
    // only our own writes can be queued now (callback is sync), don't re-process them
    obs.takeRecords();
  });

  function addRoot(sr) {
    // in english there's nothing to watch. switching to russian finds the open roots by itself
    if (!sr || lang !== "ru" || roots.has(sr)) return;
    roots.add(sr);
    obs.observe(sr, OPTS);
    scanRoot(sr);
  }

  // catch open shadow roots (custom profile layouts) as soon as they are made
  const attach = Element.prototype.attachShadow;
  if (attach) {
    Element.prototype.attachShadow = function (init) {
      const sr = attach.call(this, init);
      try { if (init && init.mode === "open") addRoot(sr); } catch (e) { /* ignore */ }
      return sr;
    };
  }

  window.__sttr_set = (l) => {
    window.__sttr = l;
    const nl = l === "ru" ? "ru" : "en";
    if (nl === lang) return;
    lang = nl;
    if (lang === "ru") start(); else { obs.disconnect(); roots.clear(); restoreAll(); }
  };

  const start = () => { obs.observe(document, OPTS); scanAll(); };
  if (lang === "ru") start();
  document.addEventListener("DOMContentLoaded", () => { if (lang === "ru") scanAll(); });
})();
