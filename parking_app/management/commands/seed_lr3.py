"""Наполнение БД для ЛР3: >=10 сотрудников (Контакты) и >=10 услуг (каталог)."""
import os
import shutil

from django.conf import settings
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw, ImageFont

from parking_app.models import Contact, Service, SliderSettings

CONTACTS = [
    ('Иванов Пётр Сергеевич', 'Директор', '+375 (29) 101-20-30', 'ivanov@autocar.by',
     'Общее руководство автостоянкой, заключение договоров с партнёрами'),
    ('Кузнецова Анна Викторовна', 'Бухгалтер', '+375 (33) 202-30-40', 'kuznetsova@autocar.by',
     'Начисление оплаты, учёт платежей клиентов, отчётность'),
    ('Петров Дмитрий Олегович', 'Администратор', '+375 (44) 303-40-50', 'petrov@autocar.by',
     'Приём клиентов, оформление договоров аренды парковочных мест'),
    ('Соколова Мария Андреевна', 'Менеджер по работе с клиентами', '+375 (29) 404-50-60', 'sokolova@autocar.by',
     'Консультации по тарифам, обработка отзывов и заявок'),
    ('Новиков Артём Игоревич', 'Охранник', '+375 (25) 505-60-70', 'novikov@autocar.by',
     'Круглосуточная охрана территории, контроль въезда и выезда'),
    ('Морозова Елена Павловна', 'Оператор видеонаблюдения', '+375 (33) 606-70-80', 'morozova@autocar.by',
     'Мониторинг камер, фиксация происшествий на стоянке'),
    ('Волков Никита Александрович', 'Техник', '+375 (44) 707-80-90', 'volkov@autocar.by',
     'Обслуживание шлагбаумов, системы распознавания номеров и освещения'),
    ('Белова Ольга Дмитриевна', 'Кассир', '+375 (29) 808-90-10', 'belova@autocar.by',
     'Приём наличной и безналичной оплаты, выдача чеков'),
    ('Зайцев Кирилл Романович', 'Мойщик автомобилей', '+375 (25) 909-10-20', 'zaitsev@autocar.by',
     'Мойка и химчистка автомобилей клиентов VIP-зоны'),
]

SERVICES = [
    ('Почасовая парковка', 'Оплата только за фактическое время стоянки. Идеально для коротких визитов.', 5, 'banner3.jpg'),
    ('Ночная стоянка', 'Хранение автомобиля с 20:00 до 08:00 под охраной и видеонаблюдением.', 60, 'banner4.jpg'),
    ('Крытый паркинг', 'Место в отапливаемом крытом паркинге, защита от снега и дождя.', 250, 'parking1.png'),
    ('Мойка автомобиля', 'Бесконтактная мойка кузова прямо на территории стоянки.', 25, 'parking2.png'),
    ('Хранение шин', 'Сезонное хранение комплекта колёс в специальном складе.', 40, 'bmw.png'),
    ('Зарядка электромобиля', 'Быстрая зарядная станция Type 2 / CCS для электромобилей.', 15, 'banner1.jpg'),
    ('Парковка мотоцикла', 'Отдельная охраняемая зона для мототехники.', 50, 'banner2.jpg'),
    ('Абонемент на год', 'Закреплённое место на 12 месяцев со скидкой 15%.', 1000, 'banner3.jpg'),
    ('Подкачка шин', 'Проверка и подкачка давления в шинах компрессором.', 3, 'bmw.png'),
    ('Эвакуатор', 'Доставка неисправного автомобиля на стоянку в пределах Минска.', 80, 'banner4.jpg'),
]

COLORS = ['#1a4a6e', '#5fc3e4', '#28a745', '#dc3545', '#ff9800', '#6a4a8e', '#0d2b45', '#e91e63', '#009688']


def make_avatar(path, text, color):
    img = Image.new('RGB', (300, 300), color)
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype('DejaVuSans-Bold.ttf', 120)
    except OSError:
        font = ImageFont.load_default()
    box = draw.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    draw.text(((300 - w) / 2 - box[0], (300 - h) / 2 - box[1]), text, fill='white', font=font)
    img.save(path)


class Command(BaseCommand):
    help = 'Добавляет сотрудников и услуги для ЛР3'

    def handle(self, *args, **options):
        media = settings.MEDIA_ROOT
        os.makedirs(os.path.join(media, 'employees'), exist_ok=True)
        os.makedirs(os.path.join(media, 'services'), exist_ok=True)

        for i, (name, position, phone, email, descr) in enumerate(CONTACTS):
            if Contact.objects.filter(full_name=name).exists():
                continue
            initials = ''.join(part[0] for part in name.split()[:2])
            rel = f'employees/avatar_{i + 1}.png'
            make_avatar(os.path.join(media, rel), initials, COLORS[i % len(COLORS)])
            Contact.objects.create(full_name=name, position=position, phone=phone,
                                   email=email, description=descr, photo=rel)

        for name, descr, price, img in SERVICES:
            if Service.objects.filter(name=name).exists():
                continue
            rel = f'services/{img}'
            dst = os.path.join(media, rel)
            if not os.path.exists(dst):
                for src_dir in (os.path.join(media, 'news'), os.path.join(settings.BASE_DIR, 'static')):
                    src = os.path.join(src_dir, img)
                    if os.path.exists(src):
                        shutil.copy(src, dst)
                        break
            Service.objects.create(name=name, description=descr, price=price, image=rel)

        SliderSettings.load()
        self.stdout.write(self.style.SUCCESS(
            f'Сотрудников: {Contact.objects.count()}, услуг: {Service.objects.count()}'))
