import { isAnswered, type Answer, type Task } from "../domain";

type Props = {
    tasks: Task[];
    currentIndex: number;
    answers: Answer[];
    isBusy: boolean;
    onChoose: (index: number) => void;
};

export function TaskList({ tasks, currentIndex, answers, isBusy, onChoose }: Props) {
    if (tasks.length === 0) {
        return <p className="empty-list">В этом наборе пока нет заданий.</p>;
    }

    return (
        <nav className="task-list" aria-label="Задания набора">
            {tasks.map((task, index) => {
                const answer = answers.find((item) => item.taskId === task.id);
                const completed = isAnswered(answer);
                return (
                    <button
                        className={`task-button${index === currentIndex ? " is-selected" : ""}`}
                        key={task.id}
                        type="button"
                        disabled={isBusy}
                        aria-current={index === currentIndex ? "step" : undefined}
                        onClick={() => onChoose(index)}
                    >
                        <span className="task-number">{String(index + 1).padStart(2, "0")}</span>
                        <span className="task-button-copy">
                            <span className="task-button-topic">{task.topic}</span>
                            <span className="task-button-title">{task.prompt}</span>
                            <span className={`task-status${completed ? " is-complete" : ""}`}>
                                {completed ? "Ответ дан" : "Не заполнено"}
                            </span>
                        </span>
                    </button>
                );
            })}
        </nav>
    );
}
