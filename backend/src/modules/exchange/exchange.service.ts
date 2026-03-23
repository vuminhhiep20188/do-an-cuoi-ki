import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ExchangePost, ExchangePostDocument } from './schemas/exchange-post.schema';
import { ExchangeRequest, ExchangeRequestDocument } from './schemas/exchange-request.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class ExchangeService {
  constructor(
    @InjectModel(ExchangePost.name) private postModel: Model<ExchangePostDocument>,
    @InjectModel(ExchangeRequest.name) private requestModel: Model<ExchangeRequestDocument>,
    private readonly notificationsService: NotificationsService,
  ) {}

  private generatePostCode(): string {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
    return `EXP-${ts}-${rand}`;
  }

  private generateRequestCode(): string {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
    return `EXR-${ts}-${rand}`;
  }

  // ─── Exchange Posts ─────────────────────────────────────────────────────────

  async findAllPosts(query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { status: 'open' };

    if (query.brand) filter.productBrand = { $regex: query.brand, $options: 'i' };
    if (query.condition) filter.productCondition = query.condition;
    if (query.volume) filter.productVolume = { $regex: query.volume, $options: 'i' };
    if (query.search) {
      filter.$or = [
        { productName: { $regex: query.search, $options: 'i' } },
        { wantedDescription: { $regex: query.search, $options: 'i' } },
      ];
    }

    let sort: any = { createdAt: -1 };
    if (query.sortBy === 'most_proposals') sort = { proposalCount: -1 };

    const [items, total] = await Promise.all([
      this.postModel
        .find(filter)
        .populate('ownerId', 'profile.fullName email')
        .sort(sort)
        .skip(skip)
        .limit(limit),
      this.postModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findPostById(id: string) {
    const post = await this.postModel
      .findById(id)
      .populate('ownerId', 'profile.fullName email');
    if (!post) throw new NotFoundException('Không tìm thấy bài đăng trao đổi');
    return { data: post };
  }

  async createPost(body: any, userId: string) {
    const {
      productName,
      productBrand,
      productVolume,
      productCondition,
      productImage,
      productDescription,
      wantedDescription,
      wantedBrand,
      wantedVolume,
    } = body;

    if (!productName) throw new BadRequestException('Tên sản phẩm là bắt buộc');
    if (!wantedDescription) throw new BadRequestException('Mô tả sản phẩm muốn đổi là bắt buộc');

    const post = await this.postModel.create({
      postCode: this.generatePostCode(),
      ownerId: new Types.ObjectId(userId),
      productName,
      productBrand,
      productVolume,
      productCondition,
      productImage,
      productDescription,
      wantedDescription,
      wantedBrand,
      wantedVolume,
    });

    return { data: post, message: 'Đăng bài trao đổi thành công' };
  }

  async closePost(id: string, userId: string) {
    const post = await this.postModel.findById(id);
    if (!post) throw new NotFoundException('Không tìm thấy bài đăng trao đổi');
    if (post.ownerId.toString() !== userId.toString()) {
      throw new ForbiddenException('Không có quyền đóng bài đăng này');
    }
    post.status = 'closed';
    await post.save();
    return { data: post, message: 'Đã đóng bài đăng trao đổi' };
  }

  async getMyPosts(userId: string, query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { ownerId: new Types.ObjectId(userId) };
    if (query.status) filter.status = query.status;

    const [items, total] = await Promise.all([
      this.postModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.postModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  // ─── Exchange Requests ──────────────────────────────────────────────────────

  async sendRequest(postId: string, body: any, proposerId: string) {
    const post = await this.postModel.findById(postId);
    if (!post) throw new NotFoundException('Không tìm thấy bài đăng trao đổi');
    if (post.status !== 'open') throw new BadRequestException('Bài đăng đã đóng');
    if (post.ownerId.toString() === proposerId.toString()) {
      throw new ForbiddenException('Không thể tự đề nghị trao đổi với bài của mình');
    }

    const {
      offeredProductName,
      offeredProductBrand,
      offeredProductVolume,
      offeredProductCondition,
      offeredProductImage,
      message,
    } = body;

    if (!offeredProductName) throw new BadRequestException('Tên sản phẩm đề nghị là bắt buộc');

    const request = await this.requestModel.create({
      requestCode: this.generateRequestCode(),
      postId: new Types.ObjectId(postId),
      proposerId: new Types.ObjectId(proposerId),
      ownerId: post.ownerId,
      offeredProductName,
      offeredProductBrand,
      offeredProductVolume,
      offeredProductCondition,
      offeredProductImage,
      message,
    });

    // Tăng số đề nghị trên bài đăng
    await this.postModel.findByIdAndUpdate(postId, { $inc: { proposalCount: 1 } });

    // Thông báo cho chủ bài đăng
    this.notificationsService
      .createNotification({
        targetType: 'user',
        targetId: post.ownerId.toString(),
        type: 'exchange_request',
        title: 'Có đề nghị trao đổi mới',
        body: `Sản phẩm "${post.productName}" nhận được đề nghị trao đổi mới`,
        data: { requestId: request._id, postId: post._id, postCode: post.postCode },
      })
      .catch(() => {});

    return { data: request, message: 'Gửi đề nghị trao đổi thành công' };
  }

  async getRequestsForPost(postId: string, userId: string) {
    const post = await this.postModel.findById(postId);
    if (!post) throw new NotFoundException('Không tìm thấy bài đăng');
    if (post.ownerId.toString() !== userId.toString()) {
      throw new ForbiddenException('Chỉ chủ bài đăng mới xem được danh sách đề nghị');
    }

    const requests = await this.requestModel
      .find({ postId: new Types.ObjectId(postId) })
      .populate('proposerId', 'profile.fullName email')
      .sort({ createdAt: -1 });

    return { data: requests };
  }

  async respondRequest(requestId: string, action: 'accept' | 'reject', userId: string) {
    // Không populate để giữ postId là ObjectId thuần
    const request = await this.requestModel.findById(requestId);
    if (!request) throw new NotFoundException('Không tìm thấy yêu cầu trao đổi');
    if (request.ownerId.toString() !== userId.toString()) {
      throw new ForbiddenException('Không có quyền xử lý yêu cầu này');
    }
    if (request.status !== 'pending') {
      throw new BadRequestException('Yêu cầu này đã được xử lý');
    }

    // Lưu postId trước khi thay đổi bất kỳ gì
    const rawPostId = request.postId;

    request.status = action === 'accept' ? 'accepted' : 'rejected';
    await request.save();

    const title = action === 'accept' ? 'Đề nghị trao đổi được chấp nhận' : 'Đề nghị trao đổi bị từ chối';
    const body = action === 'accept'
      ? 'Đề nghị trao đổi của bạn đã được chấp nhận. Hai bên vui lòng xác nhận lại thông tin.'
      : 'Đề nghị trao đổi của bạn đã bị từ chối.';

    this.notificationsService
      .createNotification({
        targetType: 'user',
        targetId: request.proposerId.toString(),
        type: action === 'accept' ? 'exchange_accepted' : 'exchange_rejected',
        title,
        body,
        data: { requestId: request._id, requestCode: request.requestCode },
      })
      .catch(() => {});

    if (action === 'accept') {
      // Đóng bài đăng — dùng rawPostId (ObjectId thuần, không populate)
      await this.postModel.findByIdAndUpdate(rawPostId, { status: 'closed' });

      // Từ chối các đề nghị còn lại trên cùng bài đăng
      await this.requestModel.updateMany(
        { postId: rawPostId, _id: { $ne: requestId }, status: 'pending' },
        { $set: { status: 'rejected' } },
      );
    }

    const message = action === 'accept' ? 'Đã chấp nhận đề nghị trao đổi' : 'Đã từ chối đề nghị trao đổi';
    return { data: request, message };
  }

  async cancelRequest(requestId: string, userId: string) {
    const request = await this.requestModel.findById(requestId);
    if (!request) throw new NotFoundException('Không tìm thấy yêu cầu trao đổi');
    if (request.proposerId.toString() !== userId.toString()) {
      throw new ForbiddenException('Không có quyền hủy yêu cầu này');
    }
    if (!['pending'].includes(request.status)) {
      throw new BadRequestException('Không thể hủy yêu cầu đã được xử lý');
    }

    request.status = 'cancelled';
    await request.save();
    await this.postModel.findByIdAndUpdate(request.postId, { $inc: { proposalCount: -1 } });

    return { data: request, message: 'Đã hủy yêu cầu trao đổi' };
  }

  async completeRequest(requestId: string, userId: string) {
    const request = await this.requestModel.findById(requestId);
    if (!request) throw new NotFoundException('Không tìm thấy yêu cầu trao đổi');
    const isParty =
      request.ownerId.toString() === userId.toString() || request.proposerId.toString() === userId.toString();
    if (!isParty) throw new ForbiddenException('Không có quyền xác nhận hoàn tất');
    if (request.status !== 'accepted') {
      throw new BadRequestException('Chỉ có thể hoàn tất khi yêu cầu đã được chấp nhận');
    }

    request.status = 'completed';
    await request.save();

    return { data: request, message: 'Đã xác nhận hoàn tất trao đổi' };
  }

  async adminGetAllPosts(query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.search) {
      filter.$or = [
        { productName: { $regex: query.search, $options: 'i' } },
        { productBrand: { $regex: query.search, $options: 'i' } },
        { postCode: { $regex: query.search, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      this.postModel
        .find(filter)
        .populate('ownerId', 'profile.fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.postModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async adminGetAllRequests(query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.postId) filter.postId = new Types.ObjectId(query.postId);
    const [items, total] = await Promise.all([
      this.requestModel
        .find(filter)
        .populate('postId', 'productName productBrand productImage postCode')
        .populate('proposerId', 'profile.fullName email')
        .populate('ownerId', 'profile.fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.requestModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async getMyRequests(userId: string, query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { proposerId: new Types.ObjectId(userId) };
    if (query.status) filter.status = query.status;

    const [items, total] = await Promise.all([
      this.requestModel
        .find(filter)
        .populate('postId', 'productName productBrand productImage postCode')
        .populate('ownerId', 'profile.fullName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.requestModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async getReceivedRequests(userId: string, query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { ownerId: new Types.ObjectId(userId) };
    if (query.status) filter.status = query.status;
    if (query.postId) filter.postId = new Types.ObjectId(query.postId);

    const [items, total] = await Promise.all([
      this.requestModel
        .find(filter)
        .populate('postId', 'productName productBrand productImage postCode')
        .populate('proposerId', 'profile.fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.requestModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }
}
