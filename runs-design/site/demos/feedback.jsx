import React, { useState } from 'react';
import { Alert, App, Button, Drawer, Empty, Modal, Skeleton, Space } from 'antd';

export function Feedback() {
  const { message } = App.useApp();
  const [overlay, setOverlay] = useState('');
  return <Space orientation="vertical" style={{ width: '100%' }}>
    <Alert type="error" showIcon title="第 3 页生成失败" description="原输入和 5 个已生成页面已保留。" />
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有符合当前筛选的稿件" />
    <Skeleton paragraph={{ rows: 1 }} active title={false} />
    <Space wrap>
      <Button onClick={() => setOverlay('modal')}>查看确认弹窗</Button>
      <Button onClick={() => setOverlay('drawer')}>查看详情抽屉</Button>
      <Button onClick={() => message.info('当前为示例数据')}>查看短反馈</Button>
    </Space>
    <Modal title="提交《家庭 AI 学习指南》v3？" open={overlay === 'modal'}
      okText="确认送审演示" cancelText="取消" onCancel={() => setOverlay('')}
      onOk={() => { setOverlay(''); message.success('示例流程已完成'); }}>
      <p>提交后副主编将查看此送审版本。此处使用假数据。</p>
    </Modal>
    <Drawer title="失败详情" open={overlay === 'drawer'} onClose={() => setOverlay('')}>
      第 3 页素材未就绪。请核对素材后单独重试。
    </Drawer>
  </Space>;
}
