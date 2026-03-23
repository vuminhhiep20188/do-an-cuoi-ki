import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User, UserDocument } from '../users/schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { MailerService } from '../mailer/mailer.service';

// In-memory store cho refresh tokens và reset tokens (production: dùng Redis)
const refreshTokenStore = new Map<string, string>(); // userId → refreshTokenHash
const resetTokenStore = new Map<string, { hash: string; expiresAt: number }>(); // email → { hash, expiresAt }

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private jwtService: JwtService,
    private config: ConfigService,
    @Optional() private readonly mailerService: MailerService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (existing) {
      throw new ConflictException('Email da duoc su dung');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.userModel.create({
      email: dto.email.toLowerCase(),
      phone: dto.phone,
      passwordHash,
      role: 'customer',
      profile: { fullName: dto.fullName },
    });

    const tokens = await this.generateTokens(user);
    this.storeRefreshToken(user._id.toString(), tokens.refreshToken);

    // Gửi email chào mừng (không chặn response)
    this.mailerService?.sendWelcome(user.email, dto.fullName).catch(() => {});

    return { user: this.sanitizeUser(user), ...tokens };
  }

  async login(dto: LoginDto) {
    const user = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (!user) {
      throw new UnauthorizedException('Email hoac mat khau khong dung');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Email hoac mat khau khong dung');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Tai khoan da bi khoa');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await this.generateTokens(user);
    this.storeRefreshToken(user._id.toString(), tokens.refreshToken);
    return { user: this.sanitizeUser(user), ...tokens };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token khong hop le');
    }

    let payload: { sub: string; email: string; role: string };
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token het han hoac khong hop le');
    }

    // Kiểm tra hash có khớp không
    const storedHash = refreshTokenStore.get(payload.sub);
    const incomingHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    if (!storedHash || storedHash !== incomingHash) {
      throw new UnauthorizedException('Refresh token da bi thu hoi');
    }

    const user = await this.userModel.findById(payload.sub).select('-passwordHash');
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Tai khoan khong hop le');
    }

    const newAccessToken = this.jwtService.sign(
      { sub: user._id.toString(), email: user.email, role: user.role },
      {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', '15m'),
      },
    );

    return { accessToken: newAccessToken };
  }

  async logout(userId: string) {
    refreshTokenStore.delete(userId);
  }

  async getMe(userId: string) {
    const user = await this.userModel.findById(userId).select('-passwordHash');
    if (!user) throw new UnauthorizedException();
    return user;
  }

  async forgotPassword(email: string) {
    const user = await this.userModel.findOne({ email: email.toLowerCase() });
    // Luôn trả thành công để tránh lộ email tồn tại
    if (!user) return { message: 'Neu email ton tai, ban se nhan duoc huong dan dat lai mat khau' };

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expiresAt = Date.now() + 15 * 60 * 1000; // 15 phút

    resetTokenStore.set(email.toLowerCase(), { hash, expiresAt });

    // Gửi email reset password
    const name = user.profile?.fullName || '';
    this.mailerService?.sendResetPassword(email, {
      name,
      resetToken,
      email,
    }).catch(() => {});
    // DEV fallback (xoá khi production)
    if (!this.mailerService || !this.config.get('MAIL_USER')) {
      console.log(`[DEV] Reset token for ${email}: ${resetToken}`);
    }

    return { message: 'Neu email ton tai, ban se nhan duoc huong dan dat lai mat khau' };
  }

  async resetPassword(email: string, token: string, newPassword: string) {
    const stored = resetTokenStore.get(email.toLowerCase());
    if (!stored || Date.now() > stored.expiresAt) {
      throw new BadRequestException('Token dat lai mat khau het han hoac khong hop le');
    }

    const hash = crypto.createHash('sha256').update(token).digest('hex');
    if (hash !== stored.hash) {
      throw new BadRequestException('Token khong hop le');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.userModel.updateOne({ email: email.toLowerCase() }, { passwordHash });

    resetTokenStore.delete(email.toLowerCase());
    // Xóa luôn refresh token để buộc đăng nhập lại
    const user = await this.userModel.findOne({ email: email.toLowerCase() });
    if (user) refreshTokenStore.delete(user._id.toString());

    return { message: 'Dat lai mat khau thanh cong. Vui long dang nhap lai.' };
  }

  private async generateTokens(user: UserDocument) {
    const payload = { sub: user._id.toString(), email: user.email, role: user.role };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get('JWT_ACCESS_SECRET'),
      expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', '15m'),
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.config.get('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', '7d'),
    });

    return { accessToken, refreshToken };
  }

  private storeRefreshToken(userId: string, refreshToken: string) {
    const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    refreshTokenStore.set(userId, hash);
  }

  private sanitizeUser(user: UserDocument) {
    const obj = user.toObject();
    delete obj.passwordHash;
    return obj;
  }
}
