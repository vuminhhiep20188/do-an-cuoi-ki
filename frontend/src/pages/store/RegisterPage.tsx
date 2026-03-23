import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Form, Input, Button, Card, Alert } from 'antd';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/auth.store';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const onFinish = async (values: any) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/register', values);
      const { user, accessToken } = res.data;
      setAuth(user, accessToken);
      toast.success(t('register.success'));
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error?.message || t('register.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-white flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md shadow-lg border-0">
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🌸</div>
          <h1 className="text-2xl font-bold text-gray-800">{t('register.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('register.subtitle')}</p>
        </div>

        {error && <Alert message={error} type="error" showIcon className="mb-4" />}

        <Form layout="vertical" onFinish={onFinish} requiredMark={false} size="large">
          <Form.Item
            name="fullName"
            label={t('register.fullName')}
            rules={[{ required: true, message: t('register.requiredName') }]}
          >
            <Input placeholder="Nguyễn Văn A" />
          </Form.Item>

          <Form.Item
            name="email"
            label={t('register.email')}
            rules={[{ required: true, message: t('register.requiredEmail') }, { type: 'email' }]}
          >
            <Input placeholder="email@example.com" />
          </Form.Item>

          <Form.Item name="phone" label={t('register.phone')}>
            <Input placeholder="0901234567" />
          </Form.Item>

          <Form.Item
            name="password"
            label={t('register.password')}
            rules={[
              { required: true, message: t('register.requiredPassword') },
              { min: 8, message: t('register.minPassword') },
              {
                pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
                message: t('register.passwordPattern'),
              },
            ]}
          >
            <Input.Password placeholder={t('register.passwordPlaceholder')} />
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed', height: 44 }}
            >
              {t('register.registerBtn')}
            </Button>
          </Form.Item>
        </Form>

        <div className="text-center text-sm text-gray-600">
          {t('register.hasAccount')}{' '}
          <Link to="/dang-nhap" className="text-purple-600 font-semibold hover:text-purple-800">
            {t('register.loginLink')}
          </Link>
        </div>
      </Card>
    </div>
  );
}
