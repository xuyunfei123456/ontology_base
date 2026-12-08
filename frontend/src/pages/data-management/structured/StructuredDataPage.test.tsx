import '@/i18n'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import pipelinesApi from '@/api/v2/pipelines'
import curatedApi from '@/api/v2/curated'
import StructuredDataPage from './StructuredDataPage'

vi.mock('@/api/v2/pipelines', () => ({
  default: { list: vi.fn() },
}))

vi.mock('@/api/v2/curated', () => ({
  default: {
    list: vi.fn(),
    delete: vi.fn(),
    approve: vi.fn(),
  },
}))

describe('StructuredDataPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('resets deleting button label after deleting one item and opening confirm for the next', async () => {
    vi.mocked(pipelinesApi.list).mockResolvedValue([
      {
        id: 'pl-1',
        name: '非结构化数据处理',
        domain: '供应链',
        status: 'published',
        target_curated_ids: ['cur-1', 'cur-2'],
      } as never,
    ])
    vi.mocked(curatedApi.list).mockResolvedValue([
      { id: 'cur-1', name: '非结构化数据处理 doc1 curated', status: 'approved', row_count: 10, quality_score: 1, produced_by_pipeline_id: 'pl-1' },
      { id: 'cur-2', name: '非结构化数据处理 doc2 curated', status: 'approved', row_count: 5, quality_score: 1, produced_by_pipeline_id: 'pl-1' },
    ])
    vi.mocked(curatedApi.delete).mockResolvedValue(undefined as never)

    render(
      <MemoryRouter>
        <StructuredDataPage />
      </MemoryRouter>
    )

    await screen.findByText('非结构化数据处理 doc1 curated')
    const deleteButtons = screen.getAllByTitle(/删除|Delete/i)
    fireEvent.click(deleteButtons[0])

    const confirmBtn = screen.getByRole('button', { name: /确认删除|Confirm Delete/i })
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(curatedApi.delete).toHaveBeenCalledWith('cur-1')
      expect(screen.queryByText('非结构化数据处理 doc1 curated')).toBeNull()
    })

    // Click delete on the second row: button must NOT be stuck on "删除中..."
    const remainingDeleteButtons = screen.getAllByTitle(/删除|Delete/i)
    fireEvent.click(remainingDeleteButtons[0])

    expect(screen.getByRole('button', { name: /确认删除|Confirm Delete/i })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /删除中|Deleting/i })).toBeNull()
  })

  it('displays all live curated datasets including earlier pipeline runs not in target_curated_ids', async () => {
    vi.mocked(pipelinesApi.list).mockResolvedValue([
      {
        id: 'pl-1',
        name: '供应链数据Pipeline',
        domain: '供应链',
        status: 'published',
        target_curated_ids: ['cur-latest'],
      } as never,
    ])
    vi.mocked(curatedApi.list).mockResolvedValue([
      { id: 'cur-latest', name: '供应链数据Pipeline latest curated', status: 'pending_review', row_count: 8, quality_score: 1, produced_by_pipeline_id: 'pl-1' },
      { id: 'cur-older', name: '供应链数据Pipeline older curated', status: 'approved', row_count: 10, quality_score: 1, produced_by_pipeline_id: 'pl-1' },
    ])

    render(
      <MemoryRouter>
        <StructuredDataPage />
      </MemoryRouter>
    )

    expect(await screen.findByText('供应链数据Pipeline latest curated')).toBeTruthy()
    expect(screen.getByText('供应链数据Pipeline older curated')).toBeTruthy()
  })
})
