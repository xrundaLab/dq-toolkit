import React, { useState } from 'react';
import { Button, Checkbox, DatePicker, Form, Input, Select, Space } from 'antd';

export function EntryForm() {
  const [saved, setSaved] = useState(false);
  return <Form layout="vertical" initialValues={{ title: '家庭 AI 学习指南', channel: '家友' }}
    onValuesChange={() => setSaved(false)} onFinish={() => setSaved(true)}>
    <Form.Item name="title" label="稿件名称" rules={[{ required: true, message: '请输入稿件名称' }]}>
      <Input allowClear />
    </Form.Item>
    <Form.Item name="channel" label="栏目">
      <Select options={[{ value: '家友' }, { value: '教育观察' }]} />
    </Form.Item>
    <Space wrap>
      <Form.Item name="due" label="交稿日期"><DatePicker /></Form.Item>
      <Form.Item name="verify" valuePropName="checked" label="质检"><Checkbox>核查引用</Checkbox></Form.Item>
    </Space>
    <Form.Item label="示例错误" validateStatus="error" help="链接格式有误，请保留原值并更正。">
      <Input defaultValue="example" />
    </Form.Item>
    <Button type="primary" htmlType="submit">验证草稿</Button>
    {saved && <p role="status">示例表单验证通过</p>}
  </Form>;
}
