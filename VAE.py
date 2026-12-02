# VAE.py
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt


# =============================================
# 1. АРХИТЕКТУРА VAE
# =============================================
class Encoder(nn.Module):
	"""Кодировщик: сжимает данные в латентное пространство"""

	def __init__(self, input_dim, hidden_dim=128, latent_dim=16):
		super(Encoder, self).__init__()
		self.model = nn.Sequential(
			nn.Linear(input_dim, hidden_dim),
			nn.BatchNorm1d(hidden_dim),
			nn.ReLU(True),
			nn.Dropout(0.2),

			nn.Linear(hidden_dim, hidden_dim // 2),
			nn.BatchNorm1d(hidden_dim // 2),
			nn.ReLU(True),
			nn.Dropout(0.2),
		)
		# Выходы: среднее и логарифм дисперсии
		self.mu = nn.Linear(hidden_dim // 2, latent_dim)
		self.logvar = nn.Linear(hidden_dim // 2, latent_dim)

	def forward(self, x):
		h = self.model(x)
		mu = self.mu(h)
		logvar = self.logvar(h)
		return mu, logvar


class Decoder(nn.Module):
	"""Декодировщик: восстанавливает данные из латентного пространства"""

	def __init__(self, latent_dim, output_dim, hidden_dim=128):
		super(Decoder, self).__init__()
		self.model = nn.Sequential(
			nn.Linear(latent_dim, hidden_dim // 2),
			nn.BatchNorm1d(hidden_dim // 2),
			nn.ReLU(True),
			nn.Dropout(0.2),

			nn.Linear(hidden_dim // 2, hidden_dim),
			nn.BatchNorm1d(hidden_dim),
			nn.ReLU(True),
			nn.Dropout(0.2),

			nn.Linear(hidden_dim, output_dim),
		)

	def forward(self, z):
		return self.model(z)


class DnDVAE(nn.Module):
	"""
	Вариационный Автоэнкодер для генерации героев D&D
	"""

	def __init__(self, input_dim, latent_dim=16, hidden_dim=128, cond_dim = 0):
		super(DnDVAE, self).__init__()
		self.latent_dim = latent_dim
		self.input_dim = input_dim
		self.cond_dim = cond_dim

		self.encoder = Encoder(input_dim + cond_dim, hidden_dim, latent_dim)
		self.decoder = Decoder(latent_dim + cond_dim, input_dim, hidden_dim)

	def reparameterize(self, mu, logvar):
		"""
		Перепараметризация: z = mu + sigma * eps
		Позволяет обучаться через градиенты
		"""
		std = torch.exp(0.5 * logvar)
		eps = torch.randn_like(std)
		return mu + eps * std

	def forward(self, x, c = None):
		enc_in = torch.cat([x, c], dim=1) if c is not None else x
		mu, logvar = self.encoder(enc_in)
		z = self.reparameterize(mu, logvar)
		dec_in = torch.cat([z, c], dim=1) if c is not None else z
		x_hat = self.decoder(dec_in)
		return x_hat, mu, logvar, z

	def generate(self, num_samples, device='cpu', conditions=None):
		"""
		Генерация новых героев из латентного пространства
		"""
		self.eval()
		with torch.no_grad():
			# Генерируем случайные латентные векторы
			z = torch.randn(num_samples, self.latent_dim, device=device)
			dec_in = torch.cat([z, conditions], dim=1) if conditions is not None else z
			generated = self.decoder(dec_in)
		return generated


# =============================================
# 2. КЛАСС ДЛЯ ОБУЧЕНИЯ VAE
# =============================================
class DnDVAETrainer:
	def __init__(self, input_dim, latent_dim=16, hidden_dim=128, device='cpu', cond_dim = 0):
		"""
		Инициализация VAE

		Args:
			input_dim: размерность входных данных (условия + признаки)
			latent_dim: размерность латентного пространства
			hidden_dim: размерность скрытых слоев
		"""
		self.device = torch.device(device)
		self.input_dim = input_dim
		self.latent_dim = latent_dim
		self.hidden_dim = hidden_dim
		self.cond_dim = cond_dim
		self.model = DnDVAE(
			input_dim=input_dim,
			latent_dim=latent_dim,
			hidden_dim=hidden_dim,
			cond_dim=cond_dim
		).to(self.device)
		self.optimizer = optim.Adam(self.model.parameters(), lr=0.001)

		self.history = {'loss': [], 'recon_loss': [], 'kl_loss': []}

		print(f" VAE инициализирован на устройстве: {device}")
		print(f"   - Входная размерность: {input_dim}")
		print(f"   - Латентное пространство: {latent_dim}")
		print(f"   - Скрытых нейронов: {hidden_dim}")

	def vae_loss(self, x, x_hat, mu, logvar, beta=1.0):
		"""
		Функция потерь VAE

		Args:
			x: исходные данные
			x_hat: восстановленные данные
			mu: среднее от энкодера
			logvar: логарифм дисперсии от энкодера
			beta: вес KL-дивергенции (β-VAE)

		Returns:
			recon_loss, kl_loss, total_loss
		"""
		# Реконструкционная ошибка (MSE)
		recon_loss = nn.MSELoss()(x_hat, x)

		# KL-дивергенция (штраф за отклонение от нормального распределения)
		kl_loss = -0.5 * torch.mean(1 + logvar - mu.pow(2) - logvar.exp())
		total_loss = recon_loss + beta * kl_loss
		return total_loss, recon_loss, kl_loss

	def train_epoch(self, dataloader, beta=1.0):
		"""
		Обучает модель на одной эпохе
		"""
		self.model.train()
		epoch_loss = 0
		epoch_recon_loss = 0
		epoch_kl_loss = 0
		num_batches = 0

		for batch in dataloader:
			if len(batch) == 2:
				x, c = batch
				x = x.to(self.device)
				c = c.to(self.device)
			else:
				(x,) = batch
				x = x.to(self.device)
				c = None

			self.optimizer.zero_grad()

			# Прямой проход
			x_hat, mu, logvar, _ = self.model(x,c)

			# Расчет потерь
			loss, recon_loss, kl_loss = self.vae_loss(x, x_hat, mu, logvar, beta)

			# Обратный проход
			loss.backward()
			self.optimizer.step()

			epoch_loss += loss.item()
			epoch_recon_loss += recon_loss.item()
			epoch_kl_loss += kl_loss.item()
			num_batches += 1

		return (epoch_loss / num_batches,
		        epoch_recon_loss / num_batches,
		        epoch_kl_loss / num_batches)

	def train_conditional(self, cond_tensor, stats_tensor, epochs=500, batch_size=8, beta=0.1, verbose=True):
		dataset = TensorDataset(stats_tensor, cond_tensor)
		dataloader = DataLoader(dataset, batch_size=batch_size, shuffle=True)

		if verbose:
			print(f"\nНачинаем обучение cVAE на {len(stats_tensor)} примерах")
			print(f"   Эпох: {epochs}, Батч-сайз: {batch_size}, β: {beta}")

		for epoch in range(1, epochs+1):
			loss, recon_loss, kl_loss = self.train_epoch(dataloader, beta=beta)

			self.history['loss'].append(loss)
			self.history['recon_loss'].append(recon_loss)
			self.history['kl_loss'].append(kl_loss)

			if verbose and (epoch % 50 == 0 or epoch == 1):
				print(f"Эпоха {epoch:4d}/{epochs} | Loss: {loss:.4f} | Recon: {recon_loss:.4f} | KL: {kl_loss:.4f}")

		if verbose:
			print("Обучение cVAE завершено")
	def train(self, full_tensor, epochs=500, batch_size=32, beta=0.1, verbose=True):
		"""
		Полный цикл обучения

		Args:
			full_tensor: тензор с данными
			epochs: количество эпох
			batch_size: размер батча
			beta: вес KL-дивергенции (рекомендуется 0.1-1.0)
			verbose: выводить ли прогресс
		"""

		if self.cond_dim > 0:
			cond_tensor = full_tensor[:, :self.cond_dim]
			stats_tensor = full_tensor[:, self.cond_dim:]
			self.train_conditional(
				cond_tensor=cond_tensor,
				stats_tensor=stats_tensor,
				epochs=epochs,
				batch_size=batch_size,
				beta=beta,
				verbose=verbose
			)
			return


		dataset = TensorDataset(full_tensor)
		dataloader = DataLoader(dataset, batch_size=batch_size, shuffle=True)

		for epoch in range(1, epochs + 1):
			loss, recon_loss, kl_loss = self.train_epoch(dataloader, beta=beta)

			self.history['loss'].append(loss)
			self.history['recon_loss'].append(recon_loss)
			self.history['kl_loss'].append(kl_loss)

	def generate_hero(self, num_samples=1, scaler=None, target_columns=None,
	                  condition_vector=None, device='cpu'):
		"""
		Генерация героев под заданное условие condition_vector.

		Args:
			num_samples: сколько кандидатов сгенерировать
			scaler: StandardScaler для обратного масштабирования статов
			target_columns: список названий статов ['Сил', 'Лов', ...]
			condition_vector: numpy-массив или torch.Tensor формы (cond_dim,) или (num_samples, cond_dim)
			device: устройство ('cpu' или 'cuda'); если None — берётся self.device
		"""

		target_device = torch.device(device) if device is not None else self.device
		self.model.to(target_device)
		self.model.eval()

		cond_tensor = None
		if self.cond_dim > 0:
			if condition_vector is None:
				raise ValueError("Для модели с cond_dim > 0 необходимо передать condition_vector")

			if isinstance(condition_vector, np.ndarray):
				cond_tensor = torch.tensor(condition_vector, dtype=torch.float32, device=target_device)
			elif isinstance(condition_vector, torch.Tensor):
				cond_tensor = condition_vector.to(device=target_device, dtype=torch.float32)
			else:
				cond_tensor = torch.tensor(condition_vector, dtype=torch.float32, device=target_device)

			# Если передан 1 вектор формы (cond_dim,), размножаем его на num_samples
			if cond_tensor.ndim == 1:
				cond_tensor = cond_tensor.unsqueeze(0).repeat(num_samples, 1)
			elif cond_tensor.shape[0] == 1 and num_samples > 1:
				cond_tensor = cond_tensor.repeat(num_samples, 1)

		with torch.no_grad():
			generated = self.model.generate(
				num_samples=num_samples,
				device=target_device,
				conditions=cond_tensor
			).cpu().numpy()

		if scaler is not None:
			generated = scaler.inverse_transform(generated)

		if target_columns is not None:
			results = [dict(zip(target_columns, generated[i])) for i in range(num_samples)]
			return results[0] if num_samples == 1 else results

		return generated

	def save(self, path='dnd_vae.pth'):
		"""Сохраняет модель"""
		torch.save({
			'model_state_dict': self.model.state_dict(),
			'optimizer_state_dict': self.optimizer.state_dict(),
			'history': self.history,
			'latent_dim': self.latent_dim,
			'input_dim': self.input_dim,
			'hidden_dim': self.hidden_dim,
		}, path)
		print(f"Модель сохранена как {path}")

	def load(self, path='dnd_vae.pth'):
		"""Загружает модель"""
		checkpoint = torch.load(path, map_location=self.device)
		self.model.load_state_dict(checkpoint['model_state_dict'])
		self.optimizer.load_state_dict(checkpoint['optimizer_state_dict'])
		self.history = checkpoint['history']
		self.latent_dim = checkpoint['latent_dim']
		self.input_dim = checkpoint['input_dim']
		self.hidden_dim = checkpoint['hidden_dim']
		print(f" Модель загружена из {path}")


# =============================================
# 3. ПРИМЕР ИСПОЛЬЗОВАНИЯ
# =============================================
if __name__ == "__main__":
	device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

	# Загрузка данных
	from load_data import load_and_prepare_data

	data = load_and_prepare_data('dnd_heroes.csv')

	full_tensor = data['full_tensor']
	input_dim = full_tensor.shape[1]  # (условия + признаки)

	print(f"\n Размерность входных данных: {input_dim}")

	# Создаем и обучаем VAE
	vae = DnDVAETrainer(
		input_dim=input_dim,
		latent_dim=8,  # Маленькое латентное пространство для 70 героев
		hidden_dim=64,
		device=device
	)

	# Обучение (500 эпох, небольшой батч)
	vae.train(full_tensor, epochs=500, batch_size=8, beta=0.1)
