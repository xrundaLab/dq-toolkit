import React from 'react';
import { Button, Space, Tag } from 'antd';
import { PlusOutlined, CheckCircleOutlined } from '@ant-design/icons';

export function Buttons() {
  return <Space wrap>
    <Button type="primary" icon={<PlusOutlined />}>新建稿件</Button>
    <Button>取消</Button>
    <Button type="text">查看记录</Button>
    <Button loading>保存中</Button>
    <Button disabled>已归档</Button>
    <Button danger>删除草稿</Button>
  </Space>;
}

export function StatusTags({ tokens, productivity }) {
  const defaults = { neutral: undefined, processing: 'processing', success: 'success', warning: 'warning', error: 'error' };
  return <Space wrap>
    {Object.entries(tokens.statusTags).map(([key, tag]) => (
      <Tag key={key} icon={key === 'success' ? <CheckCircleOutlined /> : undefined}
        color={productivity ? undefined : defaults[key]}
        style={productivity ? { color: tag.color, background: tag.background, borderColor: 'transparent' } : undefined}>
        {tag.label}
      </Tag>
    ))}
  </Space>;
}
