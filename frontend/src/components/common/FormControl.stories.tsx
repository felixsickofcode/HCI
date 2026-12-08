import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select, Textarea } from './FormControl';
const meta: Meta<typeof Textarea> = { title: 'Common/FormControl', component: Textarea };
export default meta;
export const Multiline: StoryObj<typeof Textarea> = { args: { 'aria-label': 'Nội dung góp ý', placeholder: 'Viết góp ý của bạn…', rows: 4 } };
export const FeatureSelect: StoryObj<typeof Select> = { render: () => <Select aria-label="Phần liên quan"><option value="">Chọn một phần</option><option value="reading">Giao diện đọc</option><option value="speech">Nghe đọc</option></Select> };
