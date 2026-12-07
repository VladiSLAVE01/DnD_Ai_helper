# app.py
"""
FastAPI-сервер для генерации персонажей D&D.
Запуск: uvicorn app:app --reload --host 0.0.0.0 --port 8000
"""

from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
import logging
import time
import os
from pydantic import BaseModel, Field, field_validator
from auth import create_access_token, get_current_user
from db import (
	User,
	code_expiry,
	generate_six_digit_code,
	get_db,
	hash_password,
	init_db,
	verify_password,
	HeroRecord,
)
from sqlalchemy.orm import Session
from datetime import datetime, timezone


# pydantic-схемы для авторизации
class RegisterRequest(BaseModel):
	email: str = Field(..., min_length=5, max_length=255, example="player@example.com")
	password: str = Field(..., min_length=6, max_length=128, example="secret123")

	@field_validator("email")
	@classmethod
	def normalize_email(cls, v: str) -> str:
		return v.strip().lower()

class ResendCodeRequest(BaseModel):
	email: str = Field(..., example="player@example.com")

	@field_validator("email")
	@classmethod
	def normalize_email(cls, v: str) -> str:
		return v.strip().lower()

class LoginRequest(BaseModel):
	email: str = Field(..., min_length=5, max_length=255, example="player@example.com")
	password: str = Field(..., min_length=6, max_length=128, example="secret123")

	@field_validator("email")
	@classmethod
	def normalize_email(cls, v: str) -> str:
		return v.strip().lower()

class TokenResponse(BaseModel):
	access_token: str
	token_type: str = "bearer"

class UserResponse(BaseModel):
	id: int
	email: str
	is_verified: bool

class VerifyEmailRequest(BaseModel):
	email: str = Field(..., example="player@example.com")
	code: str = Field(..., min_length=6, max_length=6, example="123456")

	@field_validator("email")
	@classmethod
	def normalize_email(cls, v: str) -> str:
		return v.strip().lower()


# НАСТРОЙКА ЛОГИРОВАНИЯ


logging.basicConfig(
	level=logging.INFO,
	format="%(asctime)s | %(levelname)s | %(message)s"
)
logger = logging.getLogger(__name__)


# ИНИЦИАЛИЗАЦИЯ FASTAPI

app = FastAPI(
	title="D&D AI Character Generator API",
	description="Генерация персонажей D&D 5e с помощью VAE + правил игры",
	version="1.0.0"
)

# CORS
app.add_middleware(
	CORSMiddleware,
	allow_origins=["*"],
	allow_methods=["*"],
	allow_headers=["*"],
)


# ЗАГРУЗКА ГЕНЕРАТОРА

logger.info(" Загрузка гибридного генератора...")
start_time = time.time()

try:
	from hybrid_generator import HybridHeroGenerator

	#⚠Модель обучается/загружается ОДИН раз при старте сервера
	generator = HybridHeroGenerator('dnd_heroes.csv', use_vae=True)
	load_time = time.time() - start_time
	logger.info(f" Генератор загружен за {load_time:.2f} сек")
except Exception as e:
	logger.error(f" Ошибка загрузки генератора: {e}")
	raise


# PYDANTIC-МОДЕЛИ
class HeroRequest(BaseModel):
	"""Запрос на генерацию героя"""
	race: str = Field(..., description="Раса персонажа", example="Дварф (Холмовой)")
	class_name: str = Field(..., description="Класс персонажа", example="Друид")


class HeroResponse(BaseModel):
	"""Ответ с готовым героем"""
	Сил: int
	Лов: int
	Тел: int
	Инт: int
	Муд: int
	Хар: int
	КД: int
	МаксХП: int
	Раса: str
	Класс: str


class ErrorResponse(BaseModel):
	"""Ответ при ошибке"""
	status: str = "error"
	message: str


@app.on_event("startup")
def on_startup_init_db():
	init_db()

@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
async def register(req: RegisterRequest, db: Session = Depends(get_db)):
	existing = db.query(User).filter(User.email == req.email).first()
	if existing:
		raise HTTPException(
			status_code = status.HTTP_409_CONFLICT,
			detail = "Пользователь с такой почтой уже зарегистрирован",
		)

	code = generate_six_digit_code()
	user = User(
		email = req.email,
		password_hash = hash_password(req.password),
		is_verified = False,
		verification_code = code,
		code_expires_at = code_expiry(minutes=15),
	)

	db.add(user)
	db.commit()
	db.refresh(user)

	# Заглушка отправки письма: пишем 6-значный код в лог
	logger.info(f"[EMAIL STUB] Код подтверждения для {user.email}: {code} ")

	return {
		"status":"ok",
		"message": "Регистрация успешна. Подтвердите почту 6-значным кодом",
		"email": user.email,
		"dev_verification_code": code,
	}

@app.post("/auth/verify-email", response_model=TokenResponse)
async def verify_email(req: VerifyEmailRequest, db: Session = Depends(get_db)):
	user = db.query(User).filter(User.email == req.email).first()
	if not user:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден")

	if user.is_verified:
		return TokenResponse(access_token=create_access_token(user.id, user.email))

	if not user.verification_code or user.verification_code != req.code.strip():
		logger.warning(f"Неверный код подтверждения для {user.email}")
		raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный код подтверждения")

	now = datetime.now(timezone.utc)
	expires_at = user.code_expires_at
	if expires_at is not None and expires_at.tzinfo is None:
		expires_at = expires_at.replace(tzinfo=timezone.utc)

	if expires_at is None or now > expires_at:
		raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Срок действия кода истёк")

	user.is_verified = True
	user.verification_code = None
	user.code_expires_at = None
	db.commit()
	db.refresh(user)

	logger.info(f"Почта подтверждена для пользователя id={user.id}, email={user.email}")
	return TokenResponse(access_token=create_access_token(user.id, user.email))

@app.post("/auth/resend-code")
async def resend_code(req: ResendCodeRequest, db: Session = Depends(get_db)):
	user = db.query(User).filter(User.email == req.email).first()
	if not user:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден")

	if user.is_verified:
		return {"status": "ok", "message": "Почта уже подтверждена"}

	code = generate_six_digit_code()
	user.verification_code = code
	user.code_expires_at = code_expiry(minutes=15)
	db.commit()

	logger.info(f"[EMAIL STUB] Повторный код подтверждения для {user.email}: {code}")
	return {
        "status": "ok",
        "message": "Новый 6-значный код отправлен (заглушка)",
        "dev_verification_code": code,
    }


@app.post("/auth/login", response_model=TokenResponse)
async def login(req: LoginRequest, db: Session = Depends(get_db)):
	user = db.query(User).filter(User.email == req.email).first()
	if not user or not verify_password(req.password, user.password_hash):
		logger.warning(f"Неудачная попытка входа для email={req.email}")
		raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверная почта или пароль",
        )

	if not user.is_verified:
		raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Почта не подтверждена. Введите 6-значный код подтверждения",
        )

	logger.info(f"Успешный вход пользователя id={user.id}, email={user.email}")
	return TokenResponse(access_token=create_access_token(user.id, user.email))


@app.get("/auth/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
	return UserResponse(
        id=current_user.id,
        email=current_user.email,
        is_verified=current_user.is_verified,
    )

# ЭНДПОИНТЫ
@app.get("/")
async def root():
	"""Корневой эндпоинт — проверка работоспособности"""
	return {
		"status": "ok",
		"message": "D&D AI Character Generator API работает",
		"docs": "/docs",
		"generate": "/generate"
	}


@app.get("/health")
async def health():
	"""Эндпоинт для проверки здоровья сервера"""
	return {
		"status": "healthy",
		"model_loaded": generator is not None,
		"heroes_in_dataset": generator.data['num_heroes']
	}


@app.get("/available")
async def available_options():
	"""
	Возвращает доступные расы и классы из датасета.
	"""
	try:
		races = generator.data['df_original']['Раса'].dropna().unique().tolist()
		classes = generator.data['df_original']['Класс'].dropna().unique().tolist()

		return {
			"status": "ok",
			"races": races,
			"classes": classes
		}
	except Exception as e:
		logger.error(f"Ошибка получения опций: {e}")
		raise HTTPException(status_code=500, detail=str(e))


# @app.post("/generate", response_model=HeroResponse)
# async def generate_hero(request: HeroRequest):
# 	"""
# 	Генерирует нового героя по расе и классу.
#
# 	- **race**: раса персонажа (например, "Дварф (Холмовой)")
# 	- **class_name**: класс персонажа (например, "Друид")
# 	"""
# 	logger.info(f" Запрос: Раса='{request.race}', Класс='{request.class_name}'")
# 	start = time.time()
#
# 	try:
# 		# Проверяем, что раса и класс существуют в датасете
# 		races = generator.data['df_original']['Раса'].unique().tolist()
# 		classes = generator.data['df_original']['Класс'].unique().tolist()
#
# 		if request.race not in races:
# 			raise HTTPException(
# 				status_code=400,
# 				detail= {"message": f"Раса '{request.race}' не найдена", "available_races": races}
# 			)
# 		if request.class_name not in classes:
# 			raise HTTPException(
# 				status_code=400,
# 				detail={"message": f"Класс '{request.class_name}' не найден", "available_classes" : classes}
# 			)
#
# 		# Генерируем героя
# 		hero = generator.generate_hero(request.race, request.class_name)
#
# 		# Добавляем расу и класс в ответ
# 		hero['Раса'] = request.race
# 		hero['Класс'] = request.class_name
#
# 		# Приводим к int (на случай float)
# 		for key in ['Сил', 'Лов', 'Тел', 'Инт', 'Муд', 'Хар', 'КД', 'МаксХП']:
# 			if key in hero:
# 				hero[key] = int(round(hero[key]))
#
# 		elapsed = time.time() - start
# 		logger.info(f" Герой сгенерирован за {elapsed * 1000:.0f} мс")
#
# 		return hero
#
# 	except HTTPException:
# 		raise
# 	except Exception as e:
# 		logger.error(f" Ошибка генерации: {e}")
# 		raise HTTPException(status_code=500, detail=str(e))
#

@app.post("/generate/batch")
async def generate_batch(requests: list[HeroRequest]):
	"""
	Генерирует несколько героев за один запрос.
	"""
	logger.info(f" Пакетный запрос: {len(requests)} героев")
	results = []

	for req in requests:
		try:
			hero = generator.generate_hero(req.race, req.class_name)
			hero['Раса'] = req.race
			hero['Класс'] = req.class_name
			for key in ['Сил', 'Лов', 'Тел', 'Инт', 'Муд', 'Хар', 'КД', 'МаксХП']:
				if key in hero:
					hero[key] = int(round(hero[key]))
			results.append(hero)
		except Exception as e:
			results.append({"error": str(e), "race": req.race, "class_name": req.class_name})

	return {"status": "ok", "heroes": results}


class SavedHeroResponse(BaseModel):
	id: int
	Сил: int
	Лов: int
	Тел: int
	Инт: int
	Муд: int
	Хар: int
	КД: int
	МаксХП: int
	Раса: str
	Класс: str
	created_at: str | None = None


class HeroListResponse(BaseModel):
	status: str = "ok"
	count: int
	heroes: list[SavedHeroResponse]


def _save_hero_for_user(db: Session, user_id: int, race: str, class_name: str, hero: dict) -> HeroRecord:
	record = HeroRecord(
	    user_id=user_id,
	    race=race,
	    class_name=class_name,
	    str_stat=int(round(hero["Сил"])),
	    dex_stat=int(round(hero["Лов"])),
	    con_stat=int(round(hero["Тел"])),
	    int_stat=int(round(hero["Инт"])),
	    wis_stat=int(round(hero["Муд"])),
	    cha_stat=int(round(hero["Хар"])),
	    ac=int(round(hero["КД"])),
	    max_hp=int(round(hero["МаксХП"])),
	)
	db.add(record)
	db.commit()
	db.refresh(record)
	return record


@app.post("/generate", response_model=SavedHeroResponse, status_code=status.HTTP_201_CREATED)
async def generate_hero(
    request: HeroRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
	"""
	Генерирует нового героя по расе и классу и сохраняет его за текущим пользователем.
	"""
	logger.info(
        f"Запрос генерации от user_id={current_user.id}: Раса='{request.race}', Класс='{request.class_name}'"
    )
	start = time.time()

	try:
		races = generator.data["df_original"]["Раса"].dropna().unique().tolist()
		classes = generator.data["df_original"]["Класс"].dropna().unique().tolist()

		if request.race not in races:
			raise HTTPException(
                status_code=400,
                detail={"message": f"Раса '{request.race}' не найдена", "available_races": races},
            )
		if request.class_name not in classes:
			raise HTTPException(
                status_code=400,
                detail={"message": f"Класс '{request.class_name}' не найден", "available_classes": classes},
            )

		hero = generator.generate_hero(request.race, request.class_name)
		hero["Раса"] = request.race
		hero["Класс"] = request.class_name

		for key in ["Сил", "Лов", "Тел", "Инт", "Муд", "Хар", "КД", "МаксХП"]:
			if key in hero:
				hero[key] = int(round(hero[key]))

		saved = _save_hero_for_user(
		    db=db,
		    user_id=current_user.id,
		    race=request.race,
		    class_name=request.class_name,
		    hero=hero,
		)

		elapsed = time.time() - start
		logger.info(f"Герой id={saved.id} сохранён для user_id={current_user.id} за {elapsed * 1000:.0f} мс")

		return saved.to_hero_dict()

	except HTTPException:
		raise
	except Exception as e:
		logger.error(f"Ошибка генерации для user_id={current_user.id}: {e}")
		raise HTTPException(status_code=500, detail=str(e))


@app.get("/heroes", response_model=HeroListResponse)
async def list_my_heroes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
	"""
	Возвращает всех героев, сгенерированных текущим пользователем.
	"""
	records = (
	    db.query(HeroRecord)
	    .filter(HeroRecord.user_id == current_user.id)
	    .order_by(HeroRecord.id.desc())
	    .all()
	)
	items = [rec.to_hero_dict() for rec in records]
	return {"status": "ok", "count": len(items), "heroes": items}


@app.get("/heroes/{hero_id}", response_model=SavedHeroResponse)
async def get_my_hero(
    hero_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
	"""
	Возвращает одного героя текущего пользователя по ID.
	"""
	record = (
	    db.query(HeroRecord)
	    .filter(HeroRecord.id == hero_id, HeroRecord.user_id == current_user.id)
	    .first()
	)
	if not record:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Герой не найден")
	return record.to_hero_dict()


@app.delete("/heroes/{hero_id}")
async def delete_my_hero(
    hero_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
	"""
	Удаляет героя текущего пользователя по ID.
	"""
	record = (
	    db.query(HeroRecord)
	    .filter(HeroRecord.id == hero_id, HeroRecord.user_id == current_user.id)
	    .first()
	)
	if not record:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Герой не найден")

	db.delete(record)
	db.commit()
	logger.info(f"Удалён герой id={hero_id} пользователя user_id={current_user.id}")
	return {"status": "ok", "deleted_id": hero_id}

if os.path.exists("static"):
	app.mount("/static", StaticFiles(directory="static", html=True), name="static")
	logger.info(" Статика подключена: /static")