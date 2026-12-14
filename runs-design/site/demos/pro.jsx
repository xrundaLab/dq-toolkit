import React, { useState } from 'react';
import { Button } from 'antd';
import { ProTable } from '@ant-design/pro-components';
import { columns, drafts } from './data.jsx';

export function EditorialList() {
  const [title, setTitle] = useState('');
  return <ProTable rowKey="id" headerTitle="家友编辑部 · 独立稿件列表" cardBordered
    columns={columns.map(column => ({ ...column, search: column.dataIndex === 'title' ? undefined : false }))}
    dataSource={drafts.filter(draft => draft.title.includes(title))}
    onSubmit={values => setTitle(values.title || '')} onReset={() => setTitle('')}
    search={{ labelWidth: 'auto', defaultCollapsed: false }}
    options={false} pagination={false} scroll={{ x: 440 }}
    toolBarRender={() => [<Button key="create" type="primary" disabled>新建稿件（宿主演示边界）</Button>]} />;
}
